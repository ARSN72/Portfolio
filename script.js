const root = document.documentElement;
const select = (selector) => document.querySelector(selector);
const selectAll = (selector) => [...document.querySelectorAll(selector)];

const AUTOPILOT_KEY = 'arsn_autopilot';
const IDLE_START_MS = 30000;
let autopilotActive = false;
try {
  autopilotActive = sessionStorage.getItem(AUTOPILOT_KEY) === '1';
  sessionStorage.removeItem(AUTOPILOT_KEY);
} catch {}
if (autopilotActive) root.classList.add('auto-fullscreen');

const projects = selectAll('.project-card');
const filterButtons = selectAll('#project-filters button');
const projectStatus = select('#project-status');
const projectsIn = (category) => projects.filter(
  (project) => category === 'all' || project.dataset.category.split(' ').includes(category)
);

select('#project-filters').hidden = false;
for (const button of filterButtons) {
  button.addEventListener('click', () => {
    const visible = new Set(projectsIn(button.dataset.filter));
    for (const project of projects) project.hidden = !visible.has(project);
    for (const filter of filterButtons) filter.setAttribute('aria-pressed', String(button === filter));
    projectStatus.textContent = visible.size === 1 ? '1 project shown.' : visible.size + ' projects shown.';
  });
}

const contactForm = select('#contact-form');
contactForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const fields = new FormData(contactForm);
  const name = fields.get('name').trim();
  const email = fields.get('email').trim();
  const message = fields.get('message').trim();
  if (!name || !message) {
    select('#contact-status').textContent = 'Enter your name and a message.';
    contactForm.elements[name ? 'message' : 'name'].focus();
    return;
  }
  const subject = encodeURIComponent('Portfolio enquiry from ' + name.replace(/[\r\n]/g, ' '));
  const body = encodeURIComponent('Name: ' + name + '\r\nEmail: ' + email + '\r\n\r\n' + message);
  select('#contact-status').textContent = 'Send the draft from your email app. You can also email me directly.';
  window.location.href = contactForm.getAttribute('action') + '?subject=' + subject + '&body=' + body;
});

function createElement(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function copyEntries(response, entries, detailsSelector) {
  for (const entry of entries) {
    const article = createElement('article');
    for (const child of entry.querySelectorAll(detailsSelector)) {
      const line = child.cloneNode(true);
      line.removeAttribute('class');
      article.append(line);
    }
    response.append(article);
  }
}

async function updateVisitCount() {
  const counter = select('#visit-counter');
  const total = select('#visit-total');
  counter.hidden = false;
  const localPreview = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const key = localPreview ? 'preview-opens' : 'portfolio-opens';
  const readSession = () => document.cookie.match(/(?:^|;\s*)arsn_visit=(pending|\d+)(?:;|$)/)?.[1];
  function saveSession(value) {
    document.cookie = 'arsn_visit=' + value + '; Path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
  }

  async function sessionTotal() {
    const saved = readSession();
    const cached = Number(saved);
    if (Number.isSafeInteger(cached) && cached > 0) return cached;

    let operation = 'get';
    if (!saved) {
      // Claim this session before sending the increment, even if the page navigates away.
      saveSession('pending');
      if (readSession() === 'pending') operation = 'hit';
    }
    const response = await fetch('https://abacus.jasoncameron.dev/' + operation + '/arsn.ionxtech.in/' + key, {
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true,
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error('Counter unavailable');
    const { value } = await response.json();
    if (!Number.isSafeInteger(value) || value < 1) throw new Error('Invalid visit count');
    saveSession(value);
    return value;
  }

  try {
    const value = navigator.locks
      ? await navigator.locks.request('arsn-visit', sessionTotal)
      : await sessionTotal();
    total.textContent = value.toLocaleString();
  } catch {
    total.textContent = '—';
    counter.title = 'Total portfolio visits unavailable';
  }
}

function sessionUptime() {
  const elapsed = Math.floor(performance.now() / 1000);
  const hours = Math.floor(elapsed / 3600);
  const minutes = Math.floor(elapsed / 60) % 60;
  return [hours && hours + 'h', minutes && minutes + 'm', elapsed % 60 + 's'].filter(Boolean).join(' ');
}

function reportedGPU() {
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    const renderer = gl?.getExtension('WEBGL_debug_renderer_info');
    return renderer ? gl.getParameter(renderer.UNMASKED_RENDERER_WEBGL) : '';
  } catch {
    return '';
  }
}

function readVisitorSession() {
  const agent = navigator.userAgent;
  const platforms = [
    [/iPhone|iPad|iPod/, 'iOS'],
    [/Android/, 'Android'],
    [/CrOS/, 'ChromeOS'],
    [/Windows/, 'Windows'],
    [/Macintosh/, 'macOS'],
    [/Linux/, 'Linux']
  ];
  const browsers = [
    [/Edg(?:A|iOS)?\/(\d+)/, 'Edge'],
    [/(?:OPR|OPiOS)\/(\d+)/, 'Opera'],
    [/(?:Firefox|FxiOS)\/(\d+)/, 'Firefox'],
    [/(?:Chrome|CriOS)\/(\d+)/, 'Chrome'],
    [/Version\/(\d+).*Safari/, 'Safari']
  ];
  const platform = navigator.userAgentData?.platform ||
    platforms.find(([pattern]) => pattern.test(agent))?.[1] || navigator.platform;
  const browser = browsers.find(([pattern]) => pattern.test(agent));
  return {
    OS: platform || 'Unavailable',
    Browser: browser ? browser[1] + ' ' + agent.match(browser[0])[1] : 'Unavailable',
    'Site host': window.location.hostname || 'Local portfolio',
    'Session uptime': sessionUptime(),
    Shell: 'AR$N browser shell',
    Resolution: window.screen.width + ' × ' + window.screen.height + ' CSS px',
    Terminal: 'AR$N web terminal',
    CPU: navigator.hardwareConcurrency ? navigator.hardwareConcurrency + ' logical processors' : 'Unavailable',
    GPU: reportedGPU() || 'Unavailable',
    Memory: navigator.deviceMemory ? '~' + navigator.deviceMemory + ' GB (reported)' : 'Unavailable',
    Timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Unavailable',
    Language: navigator.language || 'Unavailable'
  };
}

function makeReadout(fields) {
  const list = createElement('dl', '', 'boot-readout');
  for (const [label, value] of Object.entries(fields)) {
    const detail = createElement('dd', value);
    detail.title = value;
    list.append(createElement('dt', label), detail);
  }
  return list;
}

function networkDetailsLookup() {
  let request;
  return () => {
    if (request) return request;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    request = fetch('https://get.geojs.io/v1/ip/geo.json', {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: controller.signal
    }).then(async (response) => {
      if (!response.ok) throw new Error('Lookup failed');
      const data = await response.json();
      if (typeof data.ip !== 'string' || !data.ip) throw new Error('No IP address returned');
      const text = (value) => typeof value === 'string' ? value.trim() : '';
      const latitude = text(data.latitude) || (typeof data.latitude === 'number' ? String(data.latitude) : '');
      const longitude = text(data.longitude) || (typeof data.longitude === 'number' ? String(data.longitude) : '');
      const coordinates = latitude && longitude && Math.abs(Number(latitude)) <= 90 && Math.abs(Number(longitude)) <= 180
        ? Number(latitude).toFixed(6) + ', ' + Number(longitude).toFixed(6)
        : 'Unavailable';
      return {
        'IP address': data.ip,
        'ISP / network': text(data.organization_name) || 'Unavailable',
        'Approx. location': [text(data.city), text(data.region)].filter(Boolean).join(', ') || 'Unavailable',
        Country: text(data.country) || text(data.country_code) || 'Unavailable',
        'IP timezone': text(data.timezone) || 'Unavailable',
        Coordinates: coordinates
      };
    }).catch((error) => {
      request = undefined;
      throw error;
    }).finally(() => clearTimeout(timeout));
    return request;
  };
}

async function renderNetworkReadout(container, lookup) {
  const status = createElement('p', 'Loading network details…', 'session-note');
  status.setAttribute('role', 'status');
  container.append(status);
  try {
    container.replaceChildren(makeReadout(await lookup()));
  } catch {
    status.textContent = 'Network details are unavailable.';
  }
}

async function showVisitorSession(boot, continueButton, system) {
  const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const log = select('#boot-log');
  const readout = select('#boot-readout');
  const progress = select('#boot-progress');
  const pause = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
  const fields = Object.entries(system());

  if (animate) {
    for (const message of ['Reading browser session…', 'Checking display and locale…', 'Preparing terminal prompt…']) {
      log.append(createElement('li', message));
      await pause(280);
      if (boot.hidden) return;
    }
  }

  const rows = fields.map(([label, value]) => {
    const detail = createElement('dd', String(value), 'boot-pending');
    detail.title = String(value);
    return [createElement('dt', label, 'boot-pending'), detail];
  });
  readout.append(...rows.flat());
  progress.max = rows.length;
  log.hidden = true;
  select('#boot-content').hidden = false;

  for (const row of rows) {
    if (animate) await pause(Math.round(1120 / rows.length));
    if (boot.hidden) return false;
    if (row[0].textContent === 'Session uptime') {
      const uptime = sessionUptime();
      row[1].textContent = uptime;
      row[1].title = uptime;
    }
    for (const part of row) part.classList.remove('boot-pending');
    progress.value += 1;
  }

  if (animate) await pause(240);
  if (boot.hidden) return false;
  select('#boot-network').classList.remove('boot-pending');
  continueButton.disabled = false;
  continueButton.classList.remove('boot-pending');
  return true;
}

function setupTerminal(autopilotController) {
  const output = select('#terminal-output');
  const input = select('#terminal-input');
  const form = select('#terminal-form');
  const cli = select('#cli-view');
  const boot = select('#terminal-boot');
  const continueButton = select('#continue-terminal');
  const terminalWindow = select('#terminal-window');
  const screen = select('#terminal-screen');
  const hint = select('#terminal-hint');
  const desktopPointer = matchMedia('(pointer: fine)');
  const systemInfo = readVisitorSession();
  const host = systemInfo['Site host'];
  const system = () => ({ ...systemInfo, 'Session uptime': sessionUptime() });
  const lookup = networkDetailsLookup();
  const history = [];
  let historyIndex = 0;
  let draft = '';

  function makePrompt(path = shell.location()) {
    const prompt = createElement('span', 'visitor@arshan', 'terminal-prompt');
    prompt.append(createElement('span', ':' + path + '$', 'terminal-path'));
    prompt.setAttribute('aria-hidden', 'true');
    return prompt;
  }

  function commandLine(command, path) {
    const line = createElement('p', '', 'terminal-line');
    line.append(makePrompt(path), createElement('span', command, 'terminal-command'));
    return line;
  }

  function formatLink(link) {
    const label = link.textContent.trim().replace(/\s*[↗↓]$/, '');
    const href = link.getAttribute('href') || '';
    if (!href || (href.startsWith('mailto:') && label === href.slice(7))) return label;
    if (href.startsWith('?')) return label + ' (' + location.origin + location.pathname + href + ')';
    return label + ' (' + link.href + ')';
  }

  const name = select('#hero-title').textContent.trim().replace(/\.$/, '');
  const location = select('.portrait figcaption').textContent.trim();
  const role = select('.hero-role').textContent.trim();
  const bio = select('#about-bio').textContent;
  const linesFrom = (elements) => elements.map((entry) => [
    ...entry.querySelectorAll('h3, p, a')
  ].map((element) => element.tagName === 'A' ? formatLink(element) : element.textContent.trim()).join('\n')).join('\n\n') + '\n';
  const shell = createTerminalShell({
    host,
    system,
    uptime: sessionUptime,
    files: {
      '/home/visitor/README.md': 'AR$N browser shell\n\nType help to see the available commands.\nFiles under ~/ and /tmp are local to this session.\n',
      '/home/visitor/about.txt': [name, role, location, '', bio].join('\n') + '\n',
      '/home/visitor/experience.txt': linesFrom(selectAll('.timeline-item')),
      '/home/visitor/projects.txt': linesFrom(projects.map((project) => project.querySelector('.project-body'))),
      '/home/visitor/contact.txt': selectAll('#contact-links a').map((link) => link.href.replace(/^mailto:/, '')).join('\n') + '\n',
      '/etc/hostname': host + '\n',
      '/etc/os-release': 'NAME="AR$N Browser Shell"\n'
    }
  });
  const profile = createElement('div');
  profile.append(
    createElement('h2', name),
    createElement('p', role),
    createElement('p', select('.hero-disciplines').textContent.trim()),
    createElement('p', location)
  );
  const prompt = makePrompt();
  form.querySelector('.terminal-line').prepend(prompt);
  renderNetworkReadout(select('#boot-network'), lookup);
  const skullElement = select('#binary-skull-art');
  const binarySkull = typeof mountBinarySkull === 'function' && skullElement ? mountBinarySkull(skullElement) : null;

  let autoEnterTimer;
  let enterDelayTimer;
  const bootInteractionEvents = ['pointerdown', 'touchstart', 'wheel', 'scroll'];

  function hasBootSelection() {
    const selection = window.getSelection();
    return Boolean(selection && !selection.isCollapsed && boot.contains(selection.anchorNode));
  }

  function scheduleAutoEnter() {
    clearTimeout(autoEnterTimer);
    if (boot.hidden) return;
    autoEnterTimer = setTimeout(() => {
      if (boot.hidden) return;
      if (hasBootSelection()) {
        scheduleAutoEnter();
        return;
      }
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        enterTerminal();
        return;
      }
      continueButton.classList.add('is-auto-entering');
      enterDelayTimer = setTimeout(enterTerminal, 160);
    }, 47000);
  }

  function startAutoEnter() {
    if (boot.hidden) return;
    for (const type of bootInteractionEvents) boot.addEventListener(type, scheduleAutoEnter, { passive: true });
    scheduleAutoEnter();
  }

  showVisitorSession(boot, continueButton, system).then((ready) => {
    if (ready) startAutoEnter();
  });

  function renderProfile(response, includeEducation) {
    const profileWithPortrait = createElement('div', '', 'terminal-profile');
    const details = profile.cloneNode(true);
    details.append(createElement('p', bio));
    if (includeEducation) copyEntries(details, selectAll('.about-details article'), 'h3, p, ul');
    profileWithPortrait.append(select('#terminal-portrait').content.cloneNode(true), details);
    response.append(profileWithPortrait);
  }

  function enterTerminal() {
    clearTimeout(autoEnterTimer);
    clearTimeout(enterDelayTimer);
    for (const type of bootInteractionEvents) boot.removeEventListener(type, scheduleAutoEnter);
    continueButton.classList.remove('is-auto-entering');
    binarySkull?.unmount();
    boot.hidden = true;
    terminalWindow.hidden = false;
    hint.hidden = false;
    document.removeEventListener('keydown', onBootKey);
    (desktopPointer.matches ? input : screen).focus({ preventScroll: true });
    if (autopilotActive) startTerminalAutopilot();
  }

  function onBootKey(event) {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key.length !== 1 && event.key !== 'Enter' && event.key !== 'Escape') return;
    if (event.target instanceof Element && event.target.closest('a, button') && event.target !== continueButton) return;
    event.preventDefault();
    enterTerminal();
  }

  continueButton.addEventListener('click', enterTerminal);
  document.addEventListener('keydown', onBootKey);

  const categories = new Map(filterButtons.map(
    (button) => [button.dataset.filter, button.textContent.trim()]
  ));
  const categoryAliases = new Map(
    [...categories].map(([key, label]) => [label.toLowerCase(), key])
  );
  const projectUsage = 'projects [security|cloud|software|ar-vr|networking]';
  const aliases = new Map([
    ['arsn', 'whoami'], ['arshan', 'whoami'], ['ar$n', 'whoami'],
    ['certs', 'certifications'], ['cv', 'resume'], ['exit', 'gui'],
    ['neofetch', 'session'], ['fastfetch', 'session']
  ]);

  const commands = new Map([
    ['help', ['List available commands', (response) => {
      const list = createElement('ul', '', 'terminal-help');
      for (const [command, [description]] of commands) {
        const item = createElement('li');
        const shortcut = createElement('button', command, 'terminal-link');
        shortcut.type = 'button';
        shortcut.dataset.command = command;
        const argument = command === 'projects' ? projectUsage.slice(command.length) : '';
        item.append(shortcut, argument + '  —  ' + description);
        list.append(item);
      }
      response.append(
        list,
        createElement('h3', 'Shell commands'),
        createElement('p', [...shell.commands.keys(), 'history', 'man'].join(' · ')),
        createElement('p', 'Try ls, cat projects.txt | grep -i android, or man grep. Use ↑ and ↓ for history and Tab to complete a command.')
      );
    }]],
    ['whoami', ['Show the portfolio owner and ASCII portrait (arsn, arshan, ar$n)', (response) => renderProfile(response, false)]],
    ['about', ['Read bio and education', (response) => renderProfile(response, true)]],
    ['session', ['Show browser and session details', (response) => {
      response.append(makeReadout(system()));
    }]],
    ['ipinfo', ['Look up your public IP and approximate location', (response) => {
      const container = createElement('div', '', 'session-network');
      response.append(container);
      renderNetworkReadout(container, lookup);
    }]],
    ['projects', ['List projects, with an optional category', (response, argument) => {
      const category = categoryAliases.get(argument) ?? (argument || 'all');
      if (!categories.has(category)) throw new Error('Usage: ' + projectUsage);
      copyEntries(response, projectsIn(category), 'h3, .project-category, .project-details p, .project-details a');
    }]],
    ['experience', ['Browse the experience timeline', (response) => {
      copyEntries(response, selectAll('.timeline-item'), '.timeline-date, h3, .organization, .role-details, a');
    }]],
    ['skills', ['List technical skills', (response) => {
      copyEntries(response, selectAll('.skill-card'), 'h3, p');
    }]],
    ['certifications', ['List credentials and training', (response) => {
      copyEntries(response, selectAll('#certifications article'), 'h3, ul');
    }]],
    ['writing', ['See writing and publication details', (response) => {
      copyEntries(response, selectAll('#writing article'), 'h3, p, a');
    }]],
    ['contact', ['Show email, LinkedIn, and GitHub', (response) => {
      const links = select('#contact-links').cloneNode(true);
      links.removeAttribute('id');
      links.removeAttribute('class');
      const formLink = createElement('a', 'Open contact form');
      formLink.href = '?view=gui#contact';
      response.append(links, formLink);
    }]],
    ['resume', ['Download the résumé PDF', (response) => {
      const link = select('#resume-link').cloneNode(true);
      link.removeAttribute('id');
      link.removeAttribute('class');
      response.append(link);
    }]],
    ['gui', ['Open the graphical portfolio', () => select('#gui-link').click()]],
    ['clear', ['Clear the terminal', () => {
      output.replaceChildren();
    }]]
  ]);

  function resolveCommand(word) {
    const lower = word.toLowerCase();
    return aliases.get(lower) ?? (commands.has(lower) ? lower : word);
  }

  function serializeNodes(container) {
    const lines = [];
    for (const child of container.children) {
      if (child.classList.contains('terminal-portrait')) continue;
      if (child.tagName === 'DL') {
        const terms = [...child.children];
        for (let index = 0; index < terms.length; index += 2) {
          if (terms[index] && terms[index + 1]) {
            lines.push(terms[index].textContent.trim() + ': ' + terms[index + 1].textContent.trim());
          }
        }
      } else if (child.tagName === 'UL') {
        for (const item of child.children) {
          const link = item.querySelector('a');
          const text = link && item.children.length === 1 ? formatLink(link) : item.textContent.trim();
          lines.push('- ' + text);
        }
      } else if (child.tagName === 'ARTICLE' || child.tagName === 'DIV') {
        const nested = serializeNodes(child);
        if (nested) {
          if (lines.length && lines.at(-1) !== '') lines.push('');
          lines.push(nested, '');
        }
      } else if (child.tagName === 'A') {
        lines.push(formatLink(child));
      } else {
        const text = child.textContent.trim();
        if (text) lines.push(text);
      }
    }
    while (lines.at(-1) === '') lines.pop();
    return lines.join('\n');
  }

  const nonPipeable = new Set(['ipinfo', 'clear', 'gui']);
  const plainCommands = new Map([
    ['whoami', () => name + '\n'],
    ['history', () => history.map((entry, index) => String(index + 1).padStart(4) + '  ' + entry).join('\n') + '\n'],
    ['man', ([commandArg]) => {
      if (!commandArg) throw new Error('Usage: man command');
      const command = resolveCommand(commandArg);
      const description = shell.commands.get(command)?.[0] ?? commands.get(command)?.[0];
      if (!description) throw new Error('No manual entry for ' + commandArg);
      return commandArg + ' — ' + description + '\n';
    }]
  ]);
  for (const [commandName, [, action]] of commands) {
    if (plainCommands.has(commandName)) continue;
    plainCommands.set(commandName, (args) => {
      if (nonPipeable.has(commandName)) throw new Error(commandName + ': Cannot be piped or redirected');
      if (args.length && commandName !== 'projects') throw new Error('Usage: ' + commandName);
      const buffer = createElement('div');
      action(buffer, args.join(' ').toLowerCase());
      const text = serializeNodes(buffer);
      return text ? text + '\n' : '';
    });
  }
  const commandNames = [...new Set([...commands.keys(), ...shell.commands.keys(), ...plainCommands.keys(), ...aliases.keys()])];

  function runCommand(raw) {
    const value = raw.trim();
    if (!value) return;
    history.push(value);
    historyIndex = history.length;
    input.value = '';
    draft = '';
    const path = shell.location();
    const entry = createElement('div', '', 'terminal-entry');
    const response = createElement('div', '', 'terminal-response');
    try {
      const parsed = parseTerminalLine(value);
      for (const stage of parsed.stages) stage[0] = resolveCommand(stage[0]);
      const [commandName, ...args] = parsed.stages[0];
      const action = commands.get(commandName)?.[1];
      const standalone = parsed.stages.length === 1 && !parsed.redirect;
      if (standalone && action) {
        if (args.length && commandName !== 'projects') throw new Error('Usage: ' + commandName);
        if (commandName === 'clear' || commandName === 'gui') {
          action();
          return;
        }
        action(response, args.join(' ').toLowerCase());
      } else {
        const outputText = shell.execute(parsed, plainCommands);
        if (outputText) response.append(createElement('pre', outputText, 'terminal-plain'));
      }
    } catch (error) {
      response.append(createElement('p', error.message, 'terminal-error'));
    }
    prompt.querySelector('.terminal-path').textContent = ':' + shell.location() + '$';
    entry.append(commandLine(value, path), response);
    output.append(entry);
  }

  function syncInputHeight() {
    input.style.height = 'auto';
    input.style.height = input.scrollHeight + 'px';
  }

  function revealPrompt() {
    syncInputHeight();
    screen.scrollTop = screen.scrollHeight;
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    runCommand(input.value);
    revealPrompt();
    input.focus({ preventScroll: true });
  });

  function completionContext(beforeCursor) {
    let stageTokens = [];
    let afterRedirect = false;
    let tokenStart = null;
    let tokenValue = '';
    let tokenQuote = '';

    for (let index = 0; index < beforeCursor.length; index++) {
      const character = beforeCursor[index];
      if (character === '\\' && tokenQuote !== "'") {
        if (tokenStart === null) tokenStart = index;
        if (index + 1 < beforeCursor.length) tokenValue += beforeCursor[++index];
        continue;
      }
      if (tokenQuote) {
        if (character === tokenQuote) tokenQuote = '';
        else tokenValue += character;
        continue;
      }
      if (character === "'" || character === '"') {
        if (tokenStart === null) tokenStart = index;
        tokenQuote = character;
      } else if (/\s/.test(character)) {
        if (tokenStart !== null) {
          stageTokens.push(tokenValue);
          tokenStart = null;
          tokenValue = '';
        }
      } else if (character === '|' || character === '>') {
        if (tokenStart !== null) {
          stageTokens.push(tokenValue);
          tokenStart = null;
          tokenValue = '';
        }
        if (character === '|') {
          stageTokens = [];
          afterRedirect = false;
        } else {
          if (beforeCursor[index + 1] === '>') index++;
          afterRedirect = true;
        }
      } else {
        if (tokenStart === null) tokenStart = index;
        tokenValue += character;
      }
    }

    return {
      stageTokens,
      afterRedirect,
      tokenStart: tokenStart ?? beforeCursor.length,
      tokenValue,
      tokenQuote
    };
  }

  function escapeToken(value) {
    return value.replace(/([\\\s|>'"])/g, '\\$1');
  }

  function commonPrefix(items) {
    let prefix = items[0];
    for (const item of items.slice(1)) {
      while (!item.startsWith(prefix)) prefix = prefix.slice(0, -1);
    }
    return prefix;
  }

  function completeInput() {
    const cursor = input.selectionStart ?? input.value.length;
    const beforeCursor = input.value.slice(0, cursor);
    const afterCursor = input.value.slice(input.selectionEnd ?? cursor);
    const { stageTokens, afterRedirect, tokenStart, tokenValue, tokenQuote } = completionContext(beforeCursor);

    let candidates;
    let caseInsensitive = false;
    if (!afterRedirect && stageTokens.length === 0) {
      if (!tokenValue) return;
      caseInsensitive = true;
      const needle = tokenValue.toLowerCase();
      candidates = commandNames.filter((cmd) => cmd.startsWith(needle)).sort();
    } else if (!afterRedirect && stageTokens.length === 1) {
      const command = resolveCommand(stageTokens[0]);
      if (command === 'projects') {
        caseInsensitive = true;
        const needle = tokenValue.toLowerCase();
        candidates = [...categories.keys()].filter((cat) => cat.startsWith(needle)).sort();
      } else if (command === 'man') {
        caseInsensitive = true;
        const needle = tokenValue.toLowerCase();
        candidates = commandNames.filter((cmd) => cmd.startsWith(needle)).sort();
      } else {
        candidates = shell.completePath(tokenValue);
      }
    } else {
      candidates = shell.completePath(tokenValue);
    }

    if (!candidates.length) return;

    const applyToken = (nextValue, closeAndSpace) => {
      const encoded = tokenQuote
        ? tokenQuote + nextValue + (closeAndSpace && !nextValue.endsWith('/') ? tokenQuote : '')
        : escapeToken(nextValue);
      const trailing = closeAndSpace && !nextValue.endsWith('/') && !afterCursor.startsWith(' ') ? ' ' : '';
      const updated = beforeCursor.slice(0, tokenStart) + encoded + trailing + afterCursor;
      const nextCursor = tokenStart + encoded.length + trailing.length;
      input.value = updated;
      input.setSelectionRange(nextCursor, nextCursor);
      syncInputHeight();
    };

    if (candidates.length === 1) {
      applyToken(candidates[0], true);
      return;
    }

    const shared = commonPrefix(candidates);
    const currentCompare = caseInsensitive ? tokenValue.toLowerCase() : tokenValue;
    if (shared.length > currentCompare.length) {
      applyToken(shared, false);
      return;
    }

    const summary = candidates.join('  ');
    const lastEntry = output.lastElementChild;
    const lastCompletions = lastEntry?.querySelector('.terminal-completions');
    if (lastCompletions?.textContent === summary && lastEntry?.querySelector('.terminal-command')?.textContent === input.value) {
      return;
    }
    const entry = createElement('div', '', 'terminal-entry');
    const response = createElement('div', '', 'terminal-response');
    response.append(createElement('p', summary, 'terminal-completions'));
    entry.append(commandLine(input.value, shell.location()), response);
    output.append(entry);
    revealPrompt();
  }

  input.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      select('#gui-link').focus({ preventScroll: true });
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      form.requestSubmit();
      return;
    }
    if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
      event.preventDefault();
      completeInput();
      return;
    }
    if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault();
      const pageStep = Math.max(80, Math.round(screen.clientHeight * 0.85));
      screen.scrollBy({ top: event.key === 'PageUp' ? -pageStep : pageStep, behavior: 'auto' });
      return;
    }
    if ((event.shiftKey || event.ctrlKey) && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      screen.scrollBy({ top: event.key === 'ArrowUp' ? -48 : 48, behavior: 'auto' });
      return;
    }
    if ((event.ctrlKey || event.shiftKey) && (event.key === 'Home' || event.key === 'End')) {
      event.preventDefault();
      screen.scrollTop = event.key === 'Home' ? 0 : screen.scrollHeight;
      return;
    }
    if (!history.length || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    if (historyIndex === history.length && event.key === 'ArrowUp') draft = input.value;
    historyIndex = event.key === 'ArrowUp'
      ? Math.max(0, historyIndex - 1)
      : Math.min(history.length, historyIndex + 1);
    input.value = history[historyIndex] ?? draft;
    input.setSelectionRange(input.value.length, input.value.length);
    syncInputHeight();
  });

  input.addEventListener('input', syncInputHeight);

  cli.addEventListener('click', (event) => {
    const command = event.target.closest('[data-command]')?.dataset.command;
    if (!command) return;
    runCommand(command);
    revealPrompt();
    if (desktopPointer.matches) input.focus({ preventScroll: true });
  });

  screen.addEventListener('click', (event) => {
    if (!event.target.closest('a, button, input, label') && window.getSelection()?.isCollapsed) {
      input.focus({ preventScroll: true });
    }
  });

  const skullOverlay = select('#skull-overlay');
  const skullOverlayArt = select('#skull-overlay-art');
  const matrixOverlay = select('#matrix-overlay');
  const matrixCanvas = select('#matrix-canvas');
  const matrixBanner = select('#matrix-banner');
  const matrixReadout = select('#matrix-readout');
  const slangOverlay = select('#slang-overlay');
  const slangTag = select('#slang-tag');
  const slangText = select('#slang-text');
  const autoCommands = [
    'whoami', 'about', 'projects', 'projects security', 'projects cloud',
    'projects ar-vr', 'experience', 'skills', 'certifications', 'writing',
    'contact', 'session', 'ls -l', 'tree', 'cat ~/about.txt',
    'cat ~/projects.txt | grep -i android', 'uname -a', 'help'
  ];
  const staticSlangs = [
    "I'm watching you...",
    "You're being stalked.",
    "System breach detected. You're hacked.",
    'Tracing your active session...',
    'Nice firewall. Did it come free with the router?',
    'All packets belong to AR$N.',
    'Root shell hijacked. Still there?',
    'Camera light blinked. Did you see it?',
    "Don't look behind you.",
    'Exfiltrating coffee reserves... 99%',
    '404: Your privacy not found. Heh heh...',
    'Knock knock, Neo. Wrong portfolio, right hacker.',
    'Packet loss? No, I just kept your favorite ones.',
    'Your webcam just winked at me. Muhahaha!',
    'Brute-forcing your willpower... 100%.',
    'Session mirrored. Relax, I only judge browser tabs.',
    'Typing sounds detected. Wait... you touched nothing. Hahaha!',
    'Encrypting your boredom... decryption key: press any key.',
    'Ping! Yes, I know you are still staring at the screen.',
    'Nice incognito tab. Too bad DNS remembers everything.',
    'Port 443 looks cozy. Mind if I pull up a chair?',
    'Your password is... still "password123", isn\'t it?',
    'Shhh... the packets are whispering your secrets.',
    'Stealth mode: OFF. Drama mode: MAXIMUM. Muhahaha!',
    'I read your clipboard. Just kidding... or am I?',
    'Scanning your desk... yep, still need more coffee.',
    'Keep scrolling... wait, I disabled your scrollbar. Heh heh!',
    'Congratulations! You unlocked the secret AR$N root shell.',
    'ARP cache poisoned with 100% pure sarcasm.',
    'Did you really think closing one tab stops me?',
    'Your mouse cursor looks nervous. Take a breath.',
    'Zero-day detected: too much curiosity, zero key presses.',
    'Downloading more RAM to your browser... just wait.',
    'Firewall status: decorative.',
    'Warning: AR$N is live inside your viewport.',
    'You blinked twice. Telemetry updated.',
    'Handshake accepted. Your session is mine now. Hahaha!',
    'SSH tunnel established... straight to your curiosity.',
    'Reverse shell spawned in 3... 2... 1... muhahaha!',
    'I see 47 open tabs. Are you okay?',
    'Bypassing boredom filters... access granted.',
    'Traceroute complete: you are right in front of me.',
    'Packet sniffer says hello from the dark side of DOM.',
    'That awkward moment when the portfolio hacks back.',
    'No antivirus covers emotional damage from this terminal.',
    'Your ISP waves hello through the fiber line.',
    'Sleep mode denied. AR$N has the keyboard.',
    'Running nmap on your patience... port wide open.',
    'Your browser user-agent just spilled all the tea.',
    'I put a binary skull in your tab. You are welcome.',
    'Root privileges? No, root attitude.',
    'Checking /etc/passwd... relax, this is a browser sandbox.',
    'Keylogger? Nah, I already know you are idling.',
    'MAC address spoofed? Cute. Still watching.',
    'VPN on? Bold move. Still reading your screen pixels.',
    'Intrusion alert: excessive coolness detected on port 80.',
    'Your Wi-Fi password has fewer characters than this line.',
    'Hacking the mainframe... (actually just flexing JavaScript).',
    'DNS query intercepted: "how to exit AR$N terminal".',
    'Spoiler alert: pressing any key wakes you up.',
    'Payload delivered: 100% pure CSS and vanilla JS.',
    'Session cookie sniffed... tastes like chocolate chip.',
    'You thought this was a normal resume website? Hahaha!',
    'Beacon received. Target still mesmerized by green text.',
    'Watch closely... the skull knows when you flinch.',
    'Kernel panic? No, just AR$N taking the wheel.',
    'Dumping sarcasm buffer to stdout...',
    'Subdomain takeover? No, whole-screen takeover.',
    'Privilege escalation complete: visitor -> hostage (of cool UI).',
    'Ghost in the shell reporting for duty. Muhahaha!',
    'Look mom, no frameworks—and still scarier than a SIEM alert.',
    'Your fan just spun up. Totally unrelated. Heh heh...',
    'Terminal hijacked. Enjoy the show or hit any key.',
    'Intercepting idle brainwaves... 88% complete.',
    'Trust no one. Especially a portfolio that types by itself.'
  ];
  const hackerFacts = [
    'Every browser tab leaks your exact GPU renderer via WebGL without asking.',
    'Over 80% of real breaches start with phishing or reused passwords, not 3D firewalls.',
    'Public Wi-Fi without HTTPS or VPN lets anyone on the LAN inspect unencrypted DNS queries.',
    'Websites can read your CPU thread count, timezone, and screen pixels on first paint.',
    'Changing a default router password stops most automated IoT botnet scans cold.',
    'An open port is harmless on its own; an unpatched service listening on it is the risk.',
    'Many breaches happen because a developer left an API key in a public Git commit.',
    'Attackers rarely "break in"—they log in using leaked credentials from another site.',
    'EXIF metadata inside one uploaded photo can expose GPS coordinates and camera model.',
    'Hardware FIDO2 security keys neutralize automated credential-stuffing and phishing.',
    'HTTP security headers like CSP and HSTS stop entire classes of injection and downgrade attacks.',
    'Least-privilege IAM roles shrink blast radius more than any perimeter firewall.',
    'DNS over HTTPS (DoH) encrypts domain lookups so ISPs and local sniffers cannot read them.',
    'SameSite=Lax or Strict cookies block the majority of cross-site request forgery attacks.',
    'WebRTC can sometimes reveal local LAN IP addresses even when a browser VPN extension runs.',
    'MFA via SMS is vulnerable to SIM-swapping; authenticator apps and passkeys are far stronger.',
    'IDOR vulnerabilities happen when an API trusts a user-supplied ID without checking ownership.',
    'CORS misconfigurations like reflecting arbitrary Origins can expose private API responses.',
    'A single leaked .env file or .git directory on a web root can hand over database keys.',
    'Rate limiting on login and OTP endpoints stops brute-force and credential-stuffing bots.',
    'Prepared statements (parameterized queries) eliminate classic SQL injection cleanly.',
    'Content-Security-Policy with strict script nonces mitigates most stored and reflected XSS.',
    'ARP spoofing works on flat LANs because Ethernet switches trust unauthenticated ARP replies.',
    'VLAN segmentation isolates guest Wi-Fi, IoT devices, and servers from lateral movement.',
    'Rotating SSH keys and disabling password auth cuts Linux server brute-force risk dramatically.',
    'Container images running as root allow container-escape bugs to become host root compromises.',
    'Dependency confusion attacks exploit private package names left unclaimed on public registries.',
    'Clickjacking tricks users into clicking invisible iframes unless X-Frame-Options or CSP blocks it.',
    'Certificate Transparency logs publish every public TLS cert, aiding both defenders and recon.',
    'Default S3 or cloud storage ACLs remain one of the most common causes of massive data leaks.',
    'Password managers prevent phishing because they refuse to autofill on lookalike domains.',
    'Typosquatting domains abuse characters like rn vs m to spoof trusted brands in emails.',
    'Time-based log correlation turns isolated weird events into clear indicators of compromise.',
    'Wireshark packet captures quickly reveal unencrypted protocols like Telnet, FTP, and HTTP.',
    'BGP hijacking can briefly reroute internet traffic across continents if RPKI is not enforced.',
    'OSPF authentication prevents rogue routers from injecting fake shortest-path routes.',
    'STP (Spanning Tree) root-bridge hijacking can force LAN traffic through an attacker switch.',
    'DHCP starvation exhausts an IP pool so a rogue DHCP server can hand out fake gateways.',
    'HttpOnly flags keep session tokens unreadable from JavaScript even if an XSS flaw occurs.',
    'Subresource Integrity (SRI) ensures third-party CDN scripts have not been tampered with.',
    'Security headers should never rely on client-side checks alone; enforce auth on the server.',
    'Open redirects help phishing campaigns borrow trust from legitimate domain URLs.',
    'SSRF allows attackers to make a backend server query internal metadata endpoints like 169.254.169.254.',
    'Cloud metadata IMDSv2 requires session tokens, blocking simple SSRF credential theft.',
    'Supply-chain attacks target CI/CD pipelines because build runners often hold deploy secrets.',
    'GitHub Actions should pin third-party actions to full commit SHAs rather than mutable tags.',
    'Zero-trust networking verifies identity and device posture on every request, not just the VPN edge.',
    'Brute-forcing a 14-character random passphrase takes centuries longer than an 8-char password.',
    'Entropy matters more than weird symbol rules: 4 random diceware words beat P@ssw0rd1.',
    'Browser canvas fingerprinting draws hidden text and hashes tiny GPU rendering differences.',
    'AudioContext fingerprinting measures subtle math differences in how devices process sound waves.',
    'MAC address randomization on modern phones stops Wi-Fi probes from tracking you across malls.',
    'Bluetooth beacons in retail stores can triangulate foot traffic when Bluetooth stays discoverable.',
    'USB data-blocker condoms pass power pins only, stopping juice-jacking at airport kiosks.',
    'Cold-boot and DMA attacks show why full-disk encryption needs strong sleep/lock policies.',
    'Patching within 48 hours beats most opportunistic exploits that scan the public IPv4 space.',
    'Shodan indexes internet-facing banners, exposing misconfigured webcams, SCADA, and databases.',
    'A reverse proxy like Nginx hides backend stack versions when server_tokens is turned off.',
    'Load testing with JMeter uncovers DoS bottlenecks before real traffic spikes take a service down.',
    'API fuzzing often catches unhandled 500 stack traces that leak database schemas and file paths.',
    'JWTs using "alg: none" or weak HS256 secrets can be forged unless algorithms are strictly pinned.',
    'GraphQL introspection left enabled in production maps out every query and mutation for recon.',
    'Race conditions in coupon or wallet APIs let parallel requests spend the same balance twice.',
    'Path traversal (../../) escapes upload directories whenever filenames are concatenated raw.',
    'Zip-slip vulnerabilities unpack archive entries containing ../ outside the target folder.',
    'Symlink attacks in temp directories can trick privileged scripts into overwriting system files.',
    'Egress firewall filtering stops compromised servers from dialing out to command-and-control hosts.',
    'Honeypots decoy scanners into revealing new exploit payloads before they hit real servers.',
    'Incident response starts with containment and volatile memory capture, not blind rebooting.',
    'Checksum verification (SHA-256) catches corrupted or trojanized downloads before execution.',
    'Immutable backups stored offline are the last line of defense against ransomware encryption.',
    'Security by obscurity fails fast; assume attackers can inspect your endpoints and binaries.',
    'Least-privilege API keys scoped per environment stop a dev leak from touching production.',
    'Automated SAST and secret scanning in CI catch hardcoded tokens before code merges to main.',
    'The best defense stacks small wins: MFA, patching, backups, least privilege, and alert logs.'
  ];
  let autopilotRunning = false;
  let autopilotTyping = false;
  let overlaySkull = null;
  let matrixRafId = null;
  const autopilotTimers = new Set();

  function waitAuto(ms) {
    return new Promise((resolve) => {
      const id = setTimeout(() => {
        autopilotTimers.delete(id);
        resolve(autopilotRunning);
      }, ms);
      autopilotTimers.add(id);
    });
  }

  function shufflePool(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  async function typeText(text) {
    autopilotTyping = true;
    input.value = '';
    for (const ch of text) {
      if (!autopilotRunning) return false;
      input.value += ch;
      input.setSelectionRange(input.value.length, input.value.length);
      revealPrompt();
      const baseDelay = /[.,?!]/.test(ch) ? 240 : 85;
      if (!(await waitAuto(baseDelay + Math.floor(Math.random() * 60)))) return false;
    }
    autopilotTyping = false;
    return autopilotRunning;
  }

  function showTransmission(item) {
    const entry = createElement('div', '', 'terminal-entry');
    const response = createElement('div', '', 'terminal-response');
    const prefix = item.kind === 'fact' ? '[AR$N POV] ' : '[LIVE TRACE] ';
    const className = item.kind === 'fact' ? 'terminal-fact' : 'terminal-transmission';
    response.append(createElement('p', prefix + item.text, className));
    entry.append(commandLine(item.text, shell.location()), response);
    output.append(entry);
    input.value = '';
    revealPrompt();
  }

  async function buildDynamicFeeds() {
    const sys = system();
    let net = null;
    try {
      net = await lookup();
    } catch {}
    const valid = (value) => value && value !== 'Unavailable';
    const dynamicSlangs = [];
    if (valid(net?.['IP address'])) {
      dynamicSlangs.push('Your IP is ' + net['IP address'] + "... cute. Muhahaha, I'm watching you.");
    }
    if (valid(net?.['ISP / network'])) {
      dynamicSlangs.push('Running on ' + net['ISP / network'] + '? Bold of you to trust them with your packets. Heh heh...');
    }
    if (valid(net?.['Approx. location'])) {
      const place = valid(net?.Country) ? net['Approx. location'] + ', ' + net.Country : net['Approx. location'];
      dynamicSlangs.push(place + "... nice neighborhood. Don't bother closing the blinds.");
    }
    if (valid(net?.Coordinates)) {
      dynamicSlangs.push('Locked onto ' + net.Coordinates + '. Triangulating your desk lamp... muhahaha!');
    }
    if (valid(sys.Memory)) {
      dynamicSlangs.push(sys.Memory + ' of RAM just to stare at my terminal? Hahaha!');
    }
    if (valid(sys.CPU)) {
      dynamicSlangs.push(sys.CPU + ' burning cycles while I roam your screen. Hehehe...');
    }
    if (valid(sys.OS) && valid(sys.Browser)) {
      dynamicSlangs.push(sys.OS + ' + ' + sys.Browser + "? Yeah, I've seen tighter security on a toaster.");
    }
    if (valid(sys.GPU)) {
      dynamicSlangs.push('Nice GPU (' + sys.GPU + '). My 0s and 1s look great on it, right?');
    }
    if (valid(sys.Resolution)) {
      dynamicSlangs.push('Watching your ' + sys.Resolution + ' display pixel by pixel. Sit up straight.');
    }
    if (valid(sys.Timezone)) {
      dynamicSlangs.push('Local timezone ' + sys.Timezone + "... shouldn't you be asleep? Muhahaha!");
    }
    if (valid(sys.Language)) {
      dynamicSlangs.push('Locale ' + sys.Language + ' logged. I speak your language... and root.');
    }

    const terminalItems = [
      ...dynamicSlangs.map((text) => ({ kind: 'slang', text })),
      ...staticSlangs.map((text) => ({ kind: 'slang', text })),
      ...hackerFacts.map((text) => ({ kind: 'fact', text }))
    ];

    const screenItems = [
      { tag: 'BREACH ALERT', text: "YOU'RE HACKED. AR$N OWNS THIS SESSION.", alert: true },
      ...staticSlangs.map((text, index) => ({ tag: index % 2 === 0 ? 'LIVE TRACE' : 'BREACH ALERT', text, alert: true })),
      ...hackerFacts.map((text) => ({ tag: 'AR$N POV // FACT', text, alert: false }))
    ];
    if (valid(net?.['IP address'])) {
      screenItems.push({ tag: 'IP LOCKED', text: 'YOUR IP IS ' + net['IP address'] + '. HEH HEH...', alert: true });
    }
    if (valid(net?.Coordinates)) {
      screenItems.push({ tag: 'GEO TRACE', text: 'TARGET AT ' + net.Coordinates + '. WATCHING...', alert: true });
    }
    if (valid(net?.['ISP / network'])) {
      screenItems.push({ tag: 'ISP SNIFF', text: 'HI ' + net['ISP / network'].toUpperCase() + ' SUBSCRIBER.', alert: false });
    }
    if (valid(sys.Memory)) {
      screenItems.push({ tag: 'HOST SPEC', text: sys.Memory.toUpperCase() + ' LOGGED. NICE RIG.', alert: false });
    }

    return { sys, net, terminalItems, screenItems };
  }

  async function showSkullTakeover() {
    if (!skullOverlay || !skullOverlayArt || !autopilotRunning) return false;
    skullOverlay.hidden = false;
    overlaySkull = typeof mountBinarySkull === 'function' ? mountBinarySkull(skullOverlayArt) : null;
    const stayed = await waitAuto(20000);
    overlaySkull?.unmount();
    overlaySkull = null;
    skullOverlay.hidden = true;
    if (!stayed) return false;
    return waitAuto(1100);
  }

  function stopMatrixRain() {
    if (matrixRafId !== null) {
      cancelAnimationFrame(matrixRafId);
      matrixRafId = null;
    }
    if (matrixOverlay) matrixOverlay.hidden = true;
    if (matrixBanner) matrixBanner.textContent = '';
    if (matrixReadout) matrixReadout.replaceChildren();
  }

  async function showMatrixRain(sys, net) {
    if (!matrixOverlay || !matrixCanvas || !autopilotRunning) return false;
    const context = matrixCanvas.getContext('2d');
    if (!context) return false;
    matrixOverlay.hidden = false;

    const matrixBanners = [
      "YOU'RE HACKED // SESSION CAPTURED",
      'AR$N // LIVE DEVICE FEED',
      "I'M WATCHING YOU... MUHAHAHA!",
      'SYSTEM COMPROMISED // AR$N'
    ];
    if (matrixBanner) matrixBanner.textContent = matrixBanners[0];

    const readoutFields = {
      Status: "YOU'RE HACKED — LIVE TRACE ACTIVE",
      'IP address': net?.['IP address'] || 'Masked',
      'ISP / network': net?.['ISP / network'] || 'Masked',
      'Approx. location': [net?.['Approx. location'], net?.Country].filter((v) => v && v !== 'Unavailable').join(', ') || 'Unavailable',
      Coordinates: net?.Coordinates || 'Unavailable',
      OS: sys.OS,
      Browser: sys.Browser,
      CPU: sys.CPU,
      Memory: sys.Memory,
      GPU: sys.GPU,
      Resolution: sys.Resolution,
      Timezone: sys.Timezone,
      Language: sys.Language
    };
    if (matrixReadout) matrixReadout.replaceChildren();

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = matrixOverlay.clientWidth || window.innerWidth;
    const height = matrixOverlay.clientHeight || window.innerHeight;
    matrixCanvas.width = Math.floor(width * dpr);
    matrixCanvas.height = Math.floor(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);

    const fontSize = width < 640 ? 13 : 16;
    const columns = Math.max(12, Math.floor(width / fontSize));
    const drops = Array.from({ length: columns }, () => Math.floor(Math.random() * -30));
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lastTick = 0;

    function drawFrame() {
      context.fillStyle = 'rgba(8, 12, 11, 0.14)';
      context.fillRect(0, 0, width, height);
      context.font = '700 ' + fontSize + 'px Consolas, monospace';
      for (let i = 0; i < columns; i++) {
        const bit = Math.random() > 0.5 ? '1' : '0';
        const x = i * fontSize;
        const y = drops[i] * fontSize;
        context.fillStyle = Math.random() > 0.88 ? '#ecffd1' : '#c4fa72';
        context.fillText(bit, x, y);
        if (y > height && Math.random() > 0.96) drops[i] = 0;
        else drops[i] += 1;
      }
    }

    const totalMs = 40000;
    const entries = Object.entries(readoutFields);
    if (reduced) {
      for (let step = 0; step < 18; step++) drawFrame();
      if (matrixReadout) {
        for (const [label, value] of entries) {
          matrixReadout.append(createElement('dt', label), createElement('dd', String(value)));
        }
      }
      const stayed = await waitAuto(totalMs);
      stopMatrixRain();
      if (!stayed) return false;
      return waitAuto(700);
    }

    const tick = (ts) => {
      if (!autopilotRunning || matrixOverlay.hidden) {
        matrixRafId = null;
        return;
      }
      if (ts - lastTick >= 52) {
        drawFrame();
        lastTick = ts;
      }
      matrixRafId = requestAnimationFrame(tick);
    };
    matrixRafId = requestAnimationFrame(tick);

    let elapsedMatrix = 0;
    for (const [label, value] of entries) {
      if (!autopilotRunning) {
        stopMatrixRain();
        return false;
      }
      if (matrixReadout) {
        matrixReadout.append(createElement('dt', label), createElement('dd', String(value)));
      }
      if (!(await waitAuto(420))) {
        stopMatrixRain();
        return false;
      }
      elapsedMatrix += 420;
    }

    let bannerIndex = 0;
    while (elapsedMatrix < totalMs) {
      const slice = Math.min(6500, totalMs - elapsedMatrix);
      if (!(await waitAuto(slice))) {
        stopMatrixRain();
        return false;
      }
      elapsedMatrix += slice;
      if (elapsedMatrix < totalMs && matrixBanner) {
        bannerIndex = (bannerIndex + 1) % matrixBanners.length;
        matrixBanner.textContent = matrixBanners[bannerIndex];
      }
    }

    stopMatrixRain();
    return waitAuto(700);
  }

  async function showSlangTakeover(item) {
    if (!slangOverlay || !slangTag || !slangText || !autopilotRunning) return false;
    slangOverlay.classList.toggle('is-alert', Boolean(item.alert));
    slangTag.textContent = '[' + item.tag + ']';
    slangOverlay.hidden = false;

    const target = item.text;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      slangText.textContent = target;
    } else {
      const steps = 18;
      for (let frame = 0; frame <= steps; frame++) {
        if (!autopilotRunning) {
          slangOverlay.hidden = true;
          return false;
        }
        const revealCount = Math.floor((frame / steps) * target.length);
        let scrambled = '';
        for (let i = 0; i < target.length; i++) {
          if (target[i] === ' ' || i < revealCount) scrambled += target[i];
          else scrambled += Math.random() > 0.5 ? '1' : '0';
        }
        slangText.textContent = scrambled;
        if (!(await waitAuto(85))) {
          slangOverlay.hidden = true;
          return false;
        }
      }
    }

    const stayed = await waitAuto(6200);
    slangOverlay.hidden = true;
    if (!stayed) return false;
    return waitAuto(900);
  }

  async function showReconScan(sys, net) {
    if (!autopilotRunning) return false;
    if (!(await typeText('arsn-recon --live'))) return false;
    if (!(await waitAuto(420))) return false;
    const entry = createElement('div', '', 'terminal-entry');
    const response = createElement('div', '', 'terminal-response');
    entry.append(commandLine('arsn-recon --live', shell.location()), response);
    output.append(entry);
    input.value = '';

    const steps = [
      '[*] Probing active browser sandbox...',
      '[+] Target IP: ' + (net?.['IP address'] || 'masked') + ' | ISP: ' + (net?.['ISP / network'] || 'hidden'),
      '[+] Geo: ' + (net?.['Approx. location'] || 'redacted') + ' (' + (net?.Coordinates || '?, ?') + ')',
      '[+] Host: ' + sys.OS + ' | ' + sys.Browser + ' | ' + sys.CPU + ' | ' + sys.Memory,
      '[+] GPU: ' + sys.GPU,
      '[!] Recon complete. Relax — all data stayed inside your browser. Muhahaha!'
    ];
    for (const lineText of steps) {
      if (!autopilotRunning) return false;
      response.append(createElement('p', lineText, lineText.startsWith('[!]') ? 'terminal-transmission' : 'terminal-recon'));
      revealPrompt();
      if (!(await waitAuto(950))) return false;
    }
    return waitAuto(4200);
  }

  async function showFakeTransfer() {
    if (!autopilotRunning) return false;
    const entry = createElement('div', '', 'terminal-entry');
    const response = createElement('div', '', 'terminal-response');
    const lineEl = createElement('p', '', 'terminal-recon');
    const barNode = document.createTextNode('');
    lineEl.appendChild(barNode);
    response.append(lineEl);
    entry.append(commandLine('sync --telemetry /dev/null', shell.location()), response);
    output.append(entry);

    for (let pct = 10; pct <= 100; pct += 15) {
      if (!autopilotRunning) return false;
      const filled = Math.round((pct / 100) * 16);
      barNode.data = '[' + '#'.repeat(filled) + '-'.repeat(16 - filled) + '] ' + String(pct).padStart(3) + '%  Archiving session telemetry...';
      revealPrompt();
      if (!(await waitAuto(420))) return false;
    }
    lineEl.className = 'terminal-fact';
    barNode.data = '[OK] 100% routed to /dev/null. Your secrets are safe with AR$N.';
    revealPrompt();
    return waitAuto(3800);
  }

  async function startTerminalAutopilot() {
    if (autopilotRunning) return;
    autopilotRunning = true;
    const { sys, net, terminalItems, screenItems } = await buildDynamicFeeds();
    if (!autopilotRunning) return;

    let commandDeck = shufflePool(autoCommands);
    let messageDeck = shufflePool(terminalItems);
    let screenDeck = shufflePool(screenItems);
    const specialEffects = ['matrix', 'slang', 'recon', 'transfer', 'slang', 'skull', 'matrix'];
    let effectDeck = shufflePool(specialEffects);
    let steps = 0;

    while (autopilotRunning) {
      if (!commandDeck.length) commandDeck = shufflePool(autoCommands);
      const command = commandDeck.pop();
      if (!(await typeText(command))) break;
      if (!(await waitAuto(480))) break;
      runCommand(command);
      revealPrompt();
      steps += 1;
      if (!(await waitAuto(5200))) break;

      if (steps === 1 || Math.random() < 0.85) {
        if (!messageDeck.length) messageDeck = shufflePool(terminalItems);
        const item = messageDeck.pop();
        if (!(await typeText(item.text))) break;
        if (!(await waitAuto(440))) break;
        showTransmission(item);
        if (!(await waitAuto(4400))) break;
      }

      if (steps >= 2) {
        if (!effectDeck.length) effectDeck = shufflePool(specialEffects);
        const effect = steps === 2 ? 'skull' : effectDeck.pop();
        if (effect === 'skull') {
          if (!(await showSkullTakeover())) break;
        } else if (effect === 'matrix') {
          if (!(await showMatrixRain(sys, net))) break;
        } else if (effect === 'slang') {
          if (!screenDeck.length) screenDeck = shufflePool(screenItems);
          if (!(await showSlangTakeover(screenDeck.pop()))) break;
        } else if (effect === 'recon') {
          if (!(await showReconScan(sys, net))) break;
        } else if (effect === 'transfer') {
          if (!(await showFakeTransfer())) break;
        }
      }

      if (output.children.length > 9) {
        if (!(await typeText('clear'))) break;
        if (!(await waitAuto(420))) break;
        runCommand('clear');
        if (!(await waitAuto(900))) break;
      }
    }
  }

  function stopTerminalAutopilot() {
    autopilotRunning = false;
    for (const id of autopilotTimers) clearTimeout(id);
    autopilotTimers.clear();
    if (autopilotTyping) {
      input.value = '';
      autopilotTyping = false;
      syncInputHeight();
    }
    overlaySkull?.unmount();
    overlaySkull = null;
    if (skullOverlay) skullOverlay.hidden = true;
    stopMatrixRain();
    if (slangOverlay) slangOverlay.hidden = true;
    if (!terminalWindow.hidden && desktopPointer.matches) input.focus({ preventScroll: true });
  }

  autopilotController.onInterrupt = stopTerminalAutopilot;
}

function setupGUI(gui) {
  const cursorGrid = select('#cursor-grid');
  const glowPreference = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  gui.addEventListener('contextmenu', (event) => {
    if (event.target.matches('img')) event.preventDefault();
  });

  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || !glowPreference.matches) return;
    cursorGrid.style.setProperty('--cursor-x', event.clientX + 'px');
    cursorGrid.style.setProperty('--cursor-y', event.clientY + 'px');
    cursorGrid.classList.add('grid-active');
  }, { passive: true });

  const fadeGrid = () => cursorGrid.classList.remove('grid-active');
  document.documentElement.addEventListener('pointerleave', fadeGrid);
  window.addEventListener('blur', fadeGrid);
}

const autopilotController = { onInterrupt: null };
let inactivityTimer;
let lastPointer = null;

function armInactivity() {
  clearTimeout(inactivityTimer);
  if (autopilotActive) return;
  inactivityTimer = setTimeout(() => {
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed) {
      armInactivity();
      return;
    }
    document.documentElement.requestFullscreen?.().catch(() => {});
    try {
      sessionStorage.setItem(AUTOPILOT_KEY, '1');
    } catch {}
    if (root.dataset.view === 'gui' || location.search || location.hash) {
      location.replace('./');
    } else {
      location.reload();
    }
  }, IDLE_START_MS);
}

function handleUserActivity(event) {
  if (!event.isTrusted) return;
  if (autopilotActive || root.classList.contains('auto-fullscreen')) {
    if (event.type !== 'keydown') return;
    autopilotActive = false;
    root.classList.remove('auto-fullscreen');
    autopilotController.onInterrupt?.();
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    armInactivity();
    return;
  }
  if (event.type === 'pointermove') {
    if (lastPointer && Math.hypot(event.clientX - lastPointer.x, event.clientY - lastPointer.y) < 6) return;
    lastPointer = { x: event.clientX, y: event.clientY };
  }
  armInactivity();
}

for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'pointermove']) {
  window.addEventListener(type, handleUserActivity, { capture: true, passive: true });
}
armInactivity();

const gui = select('#gui-view');
select('#' + root.dataset.view + '-link').setAttribute('aria-current', 'page');
if (root.dataset.view === 'cli') {
  select('meta[name="theme-color"]').content = '#080c0b';
  for (const link of selectAll('#site-nav a')) link.href = '?view=gui' + link.hash;
  setupTerminal(autopilotController);
} else {
  setupGUI(gui);
}
select('#view-switch').hidden = false;
updateVisitCount();
