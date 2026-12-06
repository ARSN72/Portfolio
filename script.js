const root = document.documentElement;
const select = (selector) => document.querySelector(selector);
const selectAll = (selector) => [...document.querySelectorAll(selector)];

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
  for (const [label, value] of Object.entries(fields)) list.append(createElement('dt', label), createElement('dd', value));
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
        ? Number(latitude).toFixed(2) + ', ' + Number(longitude).toFixed(2)
        : 'Unavailable';
      return {
        'IP address': data.ip,
        'ISP / network': text(data.organization_name) || 'Unavailable',
        'Approx. location': [text(data.city), text(data.region)].filter(Boolean).join(', ') || 'Unavailable',
        Country: text(data.country) || text(data.country_code) || 'Unavailable',
        'IP timezone': text(data.timezone) || 'Unavailable',
        'Approx. coordinates': coordinates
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

  const rows = fields.map(([label, value]) => [
    createElement('dt', label, 'boot-pending'),
    createElement('dd', String(value), 'boot-pending')
  ]);
  readout.append(...rows.flat());
  progress.max = rows.length;
  log.hidden = true;
  select('#boot-content').hidden = false;

  for (const row of rows) {
    if (animate) await pause(Math.round(1120 / rows.length));
    if (boot.hidden) return;
    if (row[0].textContent === 'Session uptime') row[1].textContent = sessionUptime();
    for (const part of row) part.classList.remove('boot-pending');
    progress.value += 1;
  }

  if (animate) await pause(240);
  if (boot.hidden) return;
  select('#boot-network').classList.remove('boot-pending');
  continueButton.disabled = false;
  continueButton.classList.remove('boot-pending');
}

function setupTerminal() {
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

  const name = select('#hero-title').textContent.trim().replace(/\.$/, '');
  const location = select('.portrait figcaption').textContent.trim();
  const role = select('.hero-role').textContent.trim();
  const bio = select('#about-bio').textContent;
  const linesFrom = (elements) => elements.map((entry) => [
    ...entry.querySelectorAll('h3, p')
  ].map((element) => element.textContent.trim()).join('\n')).join('\n\n') + '\n';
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
  showVisitorSession(boot, continueButton, system);

  function renderProfile(response, includeEducation) {
    const profileWithPortrait = createElement('div', '', 'terminal-profile');
    const details = profile.cloneNode(true);
    details.append(createElement('p', bio));
    if (includeEducation) copyEntries(details, selectAll('.about-details article'), 'h3, p, ul');
    profileWithPortrait.append(select('#terminal-portrait').content.cloneNode(true), details);
    response.append(profileWithPortrait);
  }

  function enterTerminal() {
    boot.hidden = true;
    terminalWindow.hidden = false;
    hint.hidden = false;
    document.removeEventListener('keydown', onBootKey);
    (desktopPointer.matches ? input : screen).focus({ preventScroll: true });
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
      if (!categories.has(category)) {
        response.append(createElement('p', 'Usage: ' + projectUsage));
        return;
      }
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

  const plainCommands = new Map([
    ['whoami', () => name + '\n'],
    ['history', () => history.map((entry, index) => String(index + 1).padStart(4) + '  ' + entry).join('\n') + '\n'],
    ['man', ([name]) => {
      if (!name) throw new Error('Usage: man command');
      const command = resolveCommand(name);
      const description = shell.commands.get(command)?.[0] ?? commands.get(command)?.[0];
      if (!description) throw new Error('No manual entry for ' + name);
      return name + ' — ' + description + '\n';
    }]
  ]);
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

  function revealPrompt() {
    screen.scrollTop = screen.scrollHeight;
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    runCommand(input.value);
    revealPrompt();
    input.focus({ preventScroll: true });
  });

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
    if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      const prefix = input.value.toLowerCase();
      if (prefix && !event.shiftKey) {
        const matches = commandNames.filter((name) => name.startsWith(prefix));
        if (matches.length === 1 && matches[0] !== prefix) input.value = matches[0];
      }
      return;
    }
    if (!history.length || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    if (historyIndex === history.length && event.key === 'ArrowUp') draft = input.value;
    historyIndex = event.key === 'ArrowUp'
      ? Math.max(0, historyIndex - 1)
      : Math.min(history.length, historyIndex + 1);
    input.value = history[historyIndex] ?? draft;
    input.setSelectionRange(input.value.length, input.value.length);
  });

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

const gui = select('#gui-view');
select('#' + root.dataset.view + '-link').setAttribute('aria-current', 'page');
if (root.dataset.view === 'cli') {
  select('meta[name="theme-color"]').content = '#080c0b';
  for (const link of selectAll('#site-nav a')) link.href = '?view=gui' + link.hash;
  setupTerminal();
} else {
  setupGUI(gui);
}
select('#view-switch').hidden = false;
updateVisitCount();
