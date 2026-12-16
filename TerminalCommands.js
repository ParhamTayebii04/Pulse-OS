/* =========================================================
   PULSE OS
   TERMINAL
========================================================= */

const terminalForm = document.getElementById("terminalForm");
const terminalInput = document.getElementById("terminalInput");
const terminalOutput = document.getElementById("terminalOutput");

/* =========================================================
   COMMANDS
========================================================= */

const commands = {
    help: () => `
Available commands:

  help          Show available commands
  about         About Parham
  skills        Display technical skills
  projects      Show portfolio projects
  contact       Show contact information
  open <app>    Open app (about, projects, terminal, contact, settings, snake, ttt, guess, account, leaderboard)
  theme <name>  Switch theme (gold, light, oled, matrix, cyber, crimson, violet, pure-dark, win7)
  neofetch      Display Pulse OS system summary
  whoami        Current active user session
  uptime        Elapsed session uptime
  joke          Random dev one-liner
  date          Show current system time
  clear         Clear terminal
`,

    about: () => `
Parham
Full Stack Developer

Building modern interfaces with
HTML, CSS and JavaScript.

Status: ONLINE
`,

    skills: () => `
Core Skills:

  HTML5
  CSS3
  JavaScript ES6+
  Responsive Design
  UI/UX Architecture
  Git
  Three.js
`,

    projects: () => `
Projects:

  [01] Vira Elevator Mazandaran [LIVE]
       HTML / CSS / JavaScript / Three.js

  [02] Master Iman Kalantari Consulting [UNDER CONSTRUCTION]
       HTML5 / CSS3 / JavaScript / UI/UX

  [03] Next Project [SOON]
`,

    contact: () => `
Contact:

  GitHub     → https://github.com/ParhamTayebii04
  Karlancer  → https://karlancer.com/profile/832970
  Telegram   → https://t.me/ILPARHAMLI (@ILPARHAMLI)
  Email      → Parham.tayebii1116@gmail.com
`,

    neofetch: () => `
   ____        __         ____  _____
  / __ \\__  __/ /_______ / __ \\/ ___/
 / /_/ / / / / / ___/ // / / /\\__ \\ 
/ ____/ /_/ / (__  ) // /_/ /___/ / 
/_/    \\__,_/_/____/___/\\____//____/  

  OS:         Pulse OS v2.6 (Browser Runtime)
  Host:       Parham Portfolio Workspace
  Resolution: ${window.innerWidth}x${window.innerHeight}
  Shell:      Pulse-SH 1.0
  Engine:     Vanilla HTML5 / CSS3 / JS
`,

    whoami: () => `parham@pulse-os (role: full-stack-developer)`,

    uptime: () => {
        const sec = Math.floor(performance.now() / 1000);
        const mins = Math.floor(sec / 60);
        const remSec = sec % 60;
        return `Session uptime: ${mins}m ${remSec}s`;
    },

    joke: () => {
        const jokes = [
            "There are 10 types of people in the world: those who understand binary and those who don't.",
            "It works on my machine! — Every developer right before deployment.",
            "CSS is awesome until you center a div and suddenly three other divs move.",
            "99 little bugs in the code... take one down, patch it around... 127 little bugs in the code."
        ];
        return jokes[Math.floor(Math.random() * jokes.length)];
    },

    date: () => {
        return new Date().toLocaleString();
    }
};

/* =========================================================
   PRINT LINE
========================================================= */

function printTerminal(text, className = "") {
    if (!terminalOutput) return;

    const line = document.createElement("div");
    line.className = `terminal-line ${className}`;
    line.textContent = text;

    terminalOutput.appendChild(line);
    terminalOutput.scrollTop = terminalOutput.scrollHeight;
}

/* =========================================================
   CLEAR
========================================================= */

function clearTerminal() {
    if (!terminalOutput) return;
    terminalOutput.innerHTML = "";
}

/* =========================================================
   EXECUTE COMMAND
========================================================= */

const appAliases = {
    about: "about",
    pc: "about",
    projects: "projects",
    terminal: "terminal",
    contact: "contact",
    settings: "settings",
    snake: "game-snake",
    "game-snake": "game-snake",
    ttt: "game-tictactoe",
    tictactoe: "game-tictactoe",
    "game-tictactoe": "game-tictactoe",
    guess: "game-guess",
    "game-guess": "game-guess",
    account: "account",
    login: "account",
    profile: "account",
    leaderboard: "leaderboard",
    rank: "leaderboard",
    scores: "leaderboard"
};

function executeCommand(rawCommand) {
    const trimmed = rawCommand.trim();
    if (!trimmed) return;

    const lower = trimmed.toLowerCase();
    printTerminal(`parham@pulse:~$ ${trimmed}`, "terminal-gold");

    if (lower === "clear") {
        clearTerminal();
        return;
    }

    if (lower.startsWith("open ")) {
        const targetKey = lower.slice(5).trim();
        const mappedApp = appAliases[targetKey];
        if (mappedApp && typeof openWindow === "function") {
            openWindow(mappedApp);
            printTerminal(`Opening "${mappedApp}"...`, "terminal-green");
        } else {
            printTerminal(`Unknown app "${targetKey}". Try: about, projects, settings, snake, ttt, guess, account, leaderboard`, "terminal-error");
        }
        return;
    }

    if (lower.startsWith("theme ")) {
        const themeName = lower.slice(6).trim();
        if (typeof applyTheme === "function" && Array.isArray(allowedThemes) && allowedThemes.includes(themeName)) {
            applyTheme(themeName);
            printTerminal(`Theme switched to "${themeName}".`, "terminal-green");
        } else {
            printTerminal(`Invalid theme "${themeName}". Available: gold, light, oled, matrix, cyber, crimson, violet, pure-dark, win7`, "terminal-error");
        }
        return;
    }

    if (Object.prototype.hasOwnProperty.call(commands, lower)) {
        const result = commands[lower]();
        printTerminal(result);
        return;
    }

    printTerminal(
        `Command not found: ${lower}. Type "help".`,
        "terminal-error"
    );
}

/* =========================================================
   FORM
========================================================= */

if (terminalForm && terminalInput) {
    terminalForm.addEventListener("submit", event => {
        event.preventDefault();

        executeCommand(terminalInput.value);
        terminalInput.value = "";
    });
}