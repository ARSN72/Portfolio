function parseTerminalLine(line) {
  const tokens = [];
  let word = null;
  let quote = '';

  function finishWord() {
    if (word !== null) tokens.push({ word });
    word = null;
  }

  for (let index = 0; index < line.length; index++) {
    const character = line[index];
    if (character === '\\' && quote !== "'") {
      if (++index === line.length) throw new Error('Incomplete escape.');
      word = (word ?? '') + line[index];
    } else if (quote) {
      if (character === quote) quote = '';
      else word += character;
    } else if (character === "'" || character === '"') {
      word ??= '';
      quote = character;
    } else if (/\s/.test(character)) {
      finishWord();
    } else if (character === '|' || character === '>') {
      finishWord();
      const append = character === '>' && line[index + 1] === '>';
      tokens.push({ operator: append ? '>>' : character });
      if (append) index++;
    } else {
      word = (word ?? '') + character;
    }
  }
  if (quote) throw new Error('Unclosed quote.');
  finishWord();

  const stages = [[]];
  let redirect;
  for (const [index, token] of tokens.entries()) {
    const stage = stages.at(-1);
    if (token.word !== undefined) {
      stage.push(token.word);
    } else if (token.operator === '|') {
      if (!stage.length) throw new Error('Expected a command before |.');
      stages.push([]);
    } else {
      const target = tokens[index + 1];
      if (index !== tokens.length - 2 || target.word === undefined || !target.word) {
        throw new Error('Expected one filename after ' + token.operator + '.');
      }
      redirect = { path: target.word, append: token.operator === '>>' };
      break;
    }
  }
  if (!stages.at(-1).length) throw new Error('Expected a command.');
  return { stages, redirect };
}

function createTerminalShell({ files: initialFiles, host, system, uptime }) {
  const home = '/home/visitor';
  const files = new Map(Object.entries(initialFiles));
  const directories = new Set(['/', '/home', home, '/etc', '/tmp']);
  let cwd = home;

  function resolvePath(path) {
    if (!path) throw new Error("'': No such file or directory");
    if (path === '~' || path.startsWith('~/')) path = home + path.slice(1);
    const segments = [];
    for (const part of (path.startsWith('/') ? path : cwd + '/' + path).split('/')) {
      if (part === '..') segments.pop();
      else if (part && part !== '.') segments.push(part);
    }
    return '/' + segments.join('/');
  }

  const parentOf = (path) => path.slice(0, path.lastIndexOf('/')) || '/';
  const basename = (path) => path.split('/').at(-1);
  const exists = (path) => files.has(path) || directories.has(path);

  function readFile(path) {
    const resolved = resolvePath(path);
    if (directories.has(resolved)) throw new Error(path + ': Is a directory');
    if (!files.has(resolved)) throw new Error(path + ': No such file');
    return files.get(resolved);
  }

  function writable(path) {
    if (path.startsWith(home + '/') || path.startsWith('/tmp/')) return;
    throw new Error(path + ': Read-only path');
  }

  function writeFile(path, value) {
    writable(path);
    if (directories.has(path)) throw new Error(path + ': Is a directory');
    if (!directories.has(parentOf(path))) throw new Error(path + ': Parent directory does not exist');
    files.set(path, value);
  }

  function children(path, hidden = false) {
    return [...directories, ...files.keys()]
      .filter((entry) => entry !== path && parentOf(entry) === path)
      .filter((entry) => hidden || !basename(entry).startsWith('.'))
      .sort((left, right) => basename(left).localeCompare(basename(right)));
  }

  function options(args, allowed) {
    const flags = new Set();
    const operands = [];
    let ended = false;
    for (const arg of args) {
      if (!ended && arg === '--') ended = true;
      else if (!ended && arg.startsWith('-') && arg !== '-') {
        for (const flag of arg.slice(1)) {
          if (!allowed.includes(flag)) throw new Error('Unsupported option: -' + flag);
          flags.add(flag);
        }
      } else operands.push(arg);
    }
    return { flags, operands };
  }

  function readInput(paths, input) {
    if (!paths.length) return input;
    return paths.map((path) => path === '-' ? input : readFile(path)).join('');
  }

  const asLines = (source) => source ? source.replace(/\n$/, '').split('\n') : [];
  const toText = (lines) => lines.length ? lines.join('\n') + '\n' : '';
  const line = (value) => value + '\n';
  const bytes = (text) => new TextEncoder().encode(text).length;

  function selectLines(args, input, last) {
    let count = 10;
    if (args[0] === '-n') {
      if (!/^\d+$/.test(args[1] ?? '')) throw new Error('Usage: ' + (last ? 'tail' : 'head') + ' [-n count] [file]');
      count = Number(args[1]);
      args = args.slice(2);
    }
    const rows = asLines(readInput(args, input));
    return toText(last ? rows.slice(Math.max(0, rows.length - count)) : rows.slice(0, count));
  }

  const commands = new Map([
    ['pwd', ['Print the working directory', () => line(cwd)]],
    ['cd', ['Change directory', ([path = '~']) => {
      const target = resolvePath(path);
      if (!directories.has(target)) throw new Error(path + ': Not a directory');
      cwd = target;
      return '';
    }]],
    ['ls', ['List entries (-a, -l)', (args) => {
      const { flags, operands } = options(args, 'al');
      return (operands.length ? operands : ['.']).map((path) => {
        const resolved = resolvePath(path);
        if (!exists(resolved)) throw new Error(path + ': No such file or directory');
        const entries = directories.has(resolved) ? children(resolved, flags.has('a')) : [resolved];
        return toText(entries.map((entry) => {
          const directory = directories.has(entry);
          const name = basename(entry) + (directory ? '/' : '');
          if (!flags.has('l')) return name;
          return (directory ? 'directory' : String(bytes(files.get(entry))) + ' B').padEnd(12) + name;
        }));
      }).join('');
    }]],
    ['tree', ['List a directory recursively', ([path = '.']) => {
      const resolved = resolvePath(path);
      if (!directories.has(resolved)) throw new Error(path + ': Not a directory');
      function draw(directory, prefix = '') {
        const entries = children(directory);
        return entries.flatMap((entry, index) => {
          const last = index === entries.length - 1;
          const directoryEntry = directories.has(entry);
          const row = prefix + (last ? '└── ' : '├── ') + basename(entry) + (directoryEntry ? '/' : '');
          return directoryEntry ? [row, ...draw(entry, prefix + (last ? '    ' : '│   '))] : [row];
        });
      }
      return toText([path, ...draw(resolved)]);
    }]],
    ['cat', ['Read text files', readInput]],
    ['echo', ['Print text (-n omits the newline)', (args) => args[0] === '-n' ? args.slice(1).join(' ') : line(args.join(' '))]],
    ['head', ['Read the first lines (-n count)', (args, input) => selectLines(args, input, false)]],
    ['tail', ['Read the last lines (-n count)', (args, input) => selectLines(args, input, true)]],
    ['grep', ['Find literal text (-i, -n, -v)', (args, input) => {
      const { flags, operands } = options(args, 'inv');
      const [search, ...paths] = operands;
      if (search === undefined) throw new Error('Usage: grep [-inv] text [file]');
      const normalize = (text) => flags.has('i') ? text.toLowerCase() : text;
      const needle = normalize(search);
      return toText(asLines(readInput(paths, input)).flatMap((row, index) => {
        const found = normalize(row).includes(needle);
        return found !== flags.has('v') ? [(flags.has('n') ? (index + 1) + ':' : '') + row] : [];
      }));
    }]],
    ['wc', ['Count lines, words, and bytes (-l, -w, -c)', (args, input) => {
      const { flags, operands } = options(args, 'lwc');
      const text = readInput(operands, input);
      const counts = [
        ['l', text.split('\n').length - 1],
        ['w', text.match(/\S+/g)?.length ?? 0],
        ['c', bytes(text)]
      ];
      return line(counts.filter(([flag]) => !flags.size || flags.has(flag)).map(([, count]) => count).join(' '));
    }]],
    ['sort', ['Sort lines (-r reverses)', (args, input) => {
      const { flags, operands } = options(args, 'r');
      const rows = asLines(readInput(operands, input)).sort();
      return toText(flags.has('r') ? rows.reverse() : rows);
    }]],
    ['uniq', ['Remove adjacent duplicate lines', (args, input) => {
      const rows = asLines(readInput(args, input));
      return toText(rows.filter((row, index) => index === 0 || row !== rows[index - 1]));
    }]],
    ['mkdir', ['Create directories (-p creates parents)', (args) => {
      const { flags, operands } = options(args, 'p');
      if (!operands.length) throw new Error('Usage: mkdir [-p] directory');
      function makeDirectory(path) {
        if (directories.has(path) && flags.has('p')) return;
        writable(path);
        if (exists(path)) throw new Error(path + ': Already exists');
        const parent = parentOf(path);
        if (!directories.has(parent) && flags.has('p')) makeDirectory(parent);
        if (!directories.has(parent)) throw new Error(path + ': Parent directory does not exist');
        directories.add(path);
      }
      for (const path of operands) makeDirectory(resolvePath(path));
      return '';
    }]],
    ['touch', ['Create empty files', (args) => {
      if (!args.length) throw new Error('Usage: touch file');
      for (const path of args.map(resolvePath)) {
        if (!files.has(path)) writeFile(path, '');
      }
      return '';
    }]],
    ['rm', ['Remove files from this session', (args) => {
      if (!args.length) throw new Error('Usage: rm file');
      for (const path of args.map(resolvePath)) {
        writable(path);
        if (!files.delete(path)) throw new Error(path + ': Expected an existing file');
      }
      return '';
    }]],
    ['rmdir', ['Remove empty directories', (args) => {
      if (!args.length) throw new Error('Usage: rmdir directory');
      for (const path of args.map(resolvePath)) {
        writable(path);
        if (!directories.has(path) || children(path, true).length || cwd === path) {
          throw new Error(path + ': Expected an empty directory outside the working directory');
        }
        directories.delete(path);
      }
      return '';
    }]],
    ['cp', ['Copy a text file', (args) => transfer(args, false)]],
    ['mv', ['Move or rename a text file', (args) => transfer(args, true)]],
    ['date', ['Print the browser’s local date and time', () => line(new Date().toString())]],
    ['hostname', ['Show the portfolio hostname', () => line(host)]],
    ['uname', ['Show this shell and browser platform (-a)', (args) => {
      const { flags } = options(args, 'asnrmo');
      const fields = [['s', 'AR$N Browser Shell'], ['n', host], ['r', 'kernel unavailable'], ['m', system().OS], ['o', 'browser sandbox']];
      return line((flags.size ? fields.filter(([flag]) => flags.has('a') || flags.has(flag)) : fields.slice(0, 1)).map(([, text]) => text).join(' '));
    }]],
    ['uptime', ['Show time since this page opened', () => line('Session uptime: ' + uptime())]],
    ['env', ['List this shell’s environment', () => toText(['HOME=' + home, 'PWD=' + cwd, 'HOSTNAME=' + host, 'SHELL=arsn', 'TERM=web', 'LANG=' + system().Language])]],
    ['id', ['Print the shell identity', () => line('visitor (browser shell)')]]
  ]);

  function transfer(args, move) {
    const command = move ? 'mv' : 'cp';
    if (args.length !== 2) throw new Error('Usage: ' + command + ' source destination');
    const [source, destination] = args.map(resolvePath);
    const target = directories.has(destination) ? resolvePath(destination + '/' + basename(source)) : destination;
    if (source === target) throw new Error('Source and destination are the same file');
    const content = readFile(source);
    if (move) writable(source);
    writeFile(target, content);
    if (move) files.delete(source);
    return '';
  }

  function completePath(partial = '') {
    if (partial === '~') return ['~/'];
    const slash = partial.lastIndexOf('/');
    const dirPrefix = slash === -1 ? '' : partial.slice(0, slash + 1);
    const namePrefix = slash === -1 ? partial : partial.slice(slash + 1);
    const dirPath = dirPrefix === '' ? cwd : resolvePath(dirPrefix === '/' ? '/' : dirPrefix.slice(0, -1));
    if (!directories.has(dirPath)) return [];
    const includeHidden = namePrefix.startsWith('.');
    return children(dirPath, includeHidden)
      .filter((entry) => basename(entry).startsWith(namePrefix))
      .map((entry) => dirPrefix + basename(entry) + (directories.has(entry) ? '/' : ''));
  }

  return {
    commands,
    completePath,
    location: () => cwd === home || cwd.startsWith(home + '/') ? '~' + cwd.slice(home.length) : cwd,
    execute({ stages, redirect }, extraCommands) {
      let result = '';
      for (const [name, ...args] of stages) {
        const action = commands.get(name)?.[1] ?? extraCommands.get(name);
        if (!action) throw new Error(name + ': Command unavailable. Type help for available commands.');
        result = action(args, result);
      }
      if (!redirect) return result;
      const target = resolvePath(redirect.path);
      writeFile(target, (redirect.append ? files.get(target) ?? '' : '') + result);
      return '';
    }
  };
}
