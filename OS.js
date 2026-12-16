/* =========================================================
   PULSE OS
   MAIN CONTROLLER (MOBILE & DESKTOP EDITION)
========================================================= */

const isMobileViewport = () => window.innerWidth <= 767 || window.matchMedia("(pointer: coarse)").matches;

/* =========================================================
   STORAGE KEYS & DEFAULT ORDERS
========================================================= */

const VFS_STORAGE_KEY = "pulse-os-vfs-v1";
const ICON_POS_KEY = "pulse-desktop-icon-positions";
/* v2: everybody starts again from the new, shorter default list */
const TASKBAR_PINS_KEY = "pulse-taskbar-pins-v2";
/* Minimum free space (px) between two desktop icons, while dragging and when dropping */
const ICON_SAFE_GAP = 4;

/*
   Default desktop order (top-left, going down, then the next column).
   Games are last; their internal order is not important.
*/
const DEFAULT_DESKTOP_ORDER = [
    "about",
    "recycle-bin",
    "settings",
    "projects",
    "contact",
    "terminal",
    "game-snake",
    "game-tictactoe",
    "game-guess",
    "leaderboard",
    "account"
];

const DEFAULT_TASKBAR_PINS = [
    "about",
    "settings",
    "projects"
];

/* =========================================================
   APP REGISTRY (ONE PLACE FOR NAMES, ICONS & SEARCH KEYWORDS)
   Used by: taskbar, start menu, This PC, context menus
========================================================= */

function lineIcon(paths, color) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

const GEAR_ICON_PATH = "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z";

/*
   App levels (internal rules only, never shown to the user)
   1 CORE      : cannot be put inside a folder, cannot be deleted
   2 GAME      : can be put inside a folder, cannot be deleted (games, Account, Leaderboard)
   3 USER ITEM : user folders and notes - can be put inside a folder and deleted
*/
const APP_LEVEL = {
    CORE: 1,
    GAME: 2,
    USER_ITEM: 3
};

const APP_REGISTRY = {
    "about": {
        level: APP_LEVEL.CORE,
        label: "This PC",
        group: "app",
        keywords: ["computer", "my computer", "explorer", "files", "pc"],
        icon: lineIcon(
            '<rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line>',
            "#3b82f6"
        )
    },
    "recycle-bin": {
        level: APP_LEVEL.CORE,
        label: "Recycle Bin",
        group: "app",
        keywords: ["trash", "bin", "deleted", "restore"],
        icon: "🗑️"
    },
    "settings": {
        level: APP_LEVEL.CORE,
        label: "Settings",
        group: "app",
        keywords: ["control center", "control", "theme", "options", "preferences"],
        icon: lineIcon(`<circle cx="12" cy="12" r="3"></circle><path d="${GEAR_ICON_PATH}"></path>`, "#3b82f6")
    },
    "projects": {
        level: APP_LEVEL.CORE,
        label: "Projects",
        group: "app",
        keywords: ["portfolio", "work", "vira", "samples"],
        icon: lineIcon('<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>', "var(--gold)")
    },
    "contact": {
        level: APP_LEVEL.CORE,
        label: "Contact",
        group: "app",
        keywords: ["email", "mail", "telegram", "github", "karlancer", "hire"],
        icon: lineIcon('<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline>', "#10b981")
    },
    "terminal": {
        level: APP_LEVEL.CORE,
        label: "Terminal",
        group: "app",
        keywords: ["dev terminal", "cmd", "console", "shell", "powershell", "command"],
        icon: lineIcon('<polyline points="4 17 10 11 4 5"></polyline><line x1="12" y1="19" x2="20" y2="19"></line>', "var(--cyan)")
    },
    "game-snake": {
        level: APP_LEVEL.GAME,
        label: "Snake",
        group: "game",
        keywords: ["retro snake", "game", "play"],
        icon: "🐍"
    },
    "game-tictactoe": {
        level: APP_LEVEL.GAME,
        label: "Tic-Tac-Toe",
        group: "game",
        keywords: ["xo", "game", "play"],
        icon: lineIcon('<line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line>', "var(--gold)")
    },
    "game-guess": {
        level: APP_LEVEL.GAME,
        label: "Cyber Guess",
        group: "game",
        keywords: ["passcode", "hack", "number", "game", "play"],
        icon: lineIcon('<circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="6"></circle><circle cx="12" cy="12" r="2"></circle>', "#c084fc")
    },

    "leaderboard": {
        level: APP_LEVEL.GAME,
        label: "Leaderboard",
        group: "app",
        keywords: ["ranking", "rank", "scores", "trophy", "top players", "جدول", "رتبه", "امتیاز", "رتبه بندی"],
        icon: lineIcon('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"></path><path d="M17 4h3v2a3 3 0 0 1-3 3M7 4H4v2a3 3 0 0 0 3 3"></path>', "var(--gold)")
    },
    "account": {
        level: APP_LEVEL.GAME,
        label: "Account",
        group: "app",
        keywords: ["login", "sign in", "register", "sign up", "profile", "user", "avatar", "حساب", "ورود", "ثبت نام", "پروفایل"],
        icon: lineIcon('<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle>', "var(--cyan)")
    },

    /* Windows that are not desktop icons (they can still show on the taskbar while running) */
    "pc-properties": {
        label: "PC Properties",
        group: "hidden",
        keywords: ["system", "lab", "properties", "monitor"],
        icon: "⚙"
    },
    "folder-viewer": {
        label: "Folder Explorer",
        group: "hidden",
        pinnable: false,
        keywords: [],
        icon: "📂"
    },
    "note-editor": {
        label: "Note Sheet",
        group: "hidden",
        pinnable: false,
        keywords: [],
        icon: "📝"
    }
};

/* The 9 default desktop apps, in default order */
const SYSTEM_APPS_LIST = DEFAULT_DESKTOP_ORDER.map(id => ({ id, ...APP_REGISTRY[id] }));

function getAppLabel(appId) {
    return APP_REGISTRY[appId]?.label || appId;
}

/* Apps that are not desktop icons (folder viewer, note editor...) have no level */
function getAppLevel(appId) {
    return APP_REGISTRY[appId]?.level || 0;
}

/* Can this folder / note / app be placed inside a folder? */
function canBeInFolder(kind, id) {
    if (kind === "app") return getAppLevel(id) >= APP_LEVEL.GAME;
    return kind === "folder" || kind === "note";
}

/* Can this folder / note / app be deleted to the Recycle Bin? */
function canBeDeleted(kind, id) {
    if (kind === "app") return getAppLevel(id) >= APP_LEVEL.USER_ITEM;
    return kind === "folder" || kind === "note";
}

function isAppPinnable(appId) {
    return Boolean(APP_REGISTRY[appId]) && APP_REGISTRY[appId].pinnable !== false;
}

/* =========================================================
   SMALL HELPERS
========================================================= */

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, ch => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[ch]));
}

function generateId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function getTimeLabel() {
    return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function pluralItems(count) {
    return `${count} ${count === 1 ? "item" : "items"}`;
}

/* =========================================================
   LOCALSTORAGE VFS (FOLDERS, NOTES & RECYCLE BIN)

   Data model:
   - vfsState.folders : flat list of every folder (nested ones too)
   - vfsState.notes   : flat list of every note
   - folder.children  : [{ kind: "folder" | "note" | "app", id }]  (references only)
   - item.pinned === false means "not on the desktop" (it lives inside a folder)
   - Games ("app" children) are hidden from the desktop while they are inside a folder.
   - Level 1 apps can never be placed inside a folder (see APP_LEVEL).
========================================================= */

let vfsState = {
    folders: [],
    notes: [],
    trash: []
};

let savedIconPositions = {};
let iconPositionsMode = null; // "pc" or "mobile" - which saved layout is loaded
let activeNoteId = null;
let activeFolderId = null;
let selectedTrashIds = new Set();
let selectedDesktopKeys = new Set();
let suppressNextContextMenu = false;

/*
   Cleans up whatever is in localStorage:
   - old data stored sub-folders inside the parent (embeddedFolder) -> flatten them
   - apps inside folders are kept only if their level allows it
   - removes broken references and double parents
*/
function normalizeVfsState(parsed) {
    const rawFolders = Array.isArray(parsed.folders) ? parsed.folders : [];
    const notes = (Array.isArray(parsed.notes) ? parsed.notes : []).filter(n => n && typeof n.id === "string");
    const trash = Array.isArray(parsed.trash) ? parsed.trash : [];

    // 1) Flatten legacy embedded folders
    const queue = [...rawFolders];
    const folders = [];
    const seenFolderIds = new Set();

    while (queue.length) {
        const folder = queue.shift();
        if (!folder || typeof folder.id !== "string" || seenFolderIds.has(folder.id)) continue;

        folder.children = Array.isArray(folder.children) ? folder.children : [];
        folder.children.forEach(child => {
            if (child && child.embeddedFolder) {
                queue.push({ ...child.embeddedFolder, pinned: false });
                delete child.embeddedFolder;
            }
        });

        seenFolderIds.add(folder.id);
        folders.push(folder);
    }

    // 2) Validate children (folders/notes only, must exist, one parent each)
    const noteIds = new Set(notes.map(n => n.id));
    const claimed = new Set();

    folders.forEach(folder => {
        folder.children = folder.children
            .filter(child => {
                if (!child || !canBeInFolder(child.kind, child.id)) return false;
                if (child.kind === "folder" && child.id === folder.id) return false;

                let exists = true;
                if (child.kind === "folder") exists = seenFolderIds.has(child.id);
                if (child.kind === "note") exists = noteIds.has(child.id);
                const claimKey = `${child.kind}:${child.id}`;
                if (!exists || claimed.has(claimKey)) return false;

                claimed.add(claimKey);
                return true;
            })
            .map(child => ({ kind: child.kind, id: child.id }));
    });

    // 3) Anything inside a folder is hidden from the desktop
    folders.forEach(f => {
        if (claimed.has(`folder:${f.id}`)) f.pinned = false;
    });
    notes.forEach(n => {
        if (claimed.has(`note:${n.id}`)) n.pinned = false;
    });

    return { folders, notes, trash };
}

function loadVfsState() {
    try {
        const raw = localStorage.getItem(VFS_STORAGE_KEY);
        if (raw) {
            vfsState = normalizeVfsState(JSON.parse(raw) || {});
        }
    } catch (err) {
        /* Ignore storage read errors */
    }
}

function saveVfsState() {
    try {
        localStorage.setItem(VFS_STORAGE_KEY, JSON.stringify(vfsState));
    } catch (err) {
        /* Ignore storage write errors */
    }
}

function sanitizeEntityName(rawName, maxLen = 28) {
    if (typeof rawName !== "string") return null;
    const trimmed = rawName.trim();
    if (!trimmed || trimmed.length > maxLen) return null;
    if (!/^[\u0600-\u06FFa-zA-Z0-9 _-]+$/.test(trimmed)) return null;
    return trimmed;
}

loadVfsState();

/* Phone and PC have different grids, so each one remembers its own icon positions */
function getCurrentIconMode() {
    return isMobileViewport() ? "mobile" : "pc";
}

function getIconPositionsStorageKey(mode) {
    return mode === "mobile" ? `${ICON_POS_KEY}-mobile` : ICON_POS_KEY;
}

function loadSavedIconPositions() {
    iconPositionsMode = getCurrentIconMode();

    try {
        const rawPos = localStorage.getItem(getIconPositionsStorageKey(iconPositionsMode));
        savedIconPositions = rawPos ? JSON.parse(rawPos) || {} : {};
    } catch (err) {
        savedIconPositions = {};
    }
}

function saveIconPositions() {
    try {
        localStorage.setItem(getIconPositionsStorageKey(iconPositionsMode), JSON.stringify(savedIconPositions));
    } catch (err) {
        /* Ignore storage errors */
    }
}

loadSavedIconPositions();

/* =========================================================
   VFS HELPERS (LOOKUP, PARENTS, MOVE)
========================================================= */

function getEntity(kind, id) {
    // Games are not stored in vfsState, so a small description object is returned
    if (kind === "app") {
        return APP_REGISTRY[id] ? { id, name: APP_REGISTRY[id].label } : null;
    }

    const list = kind === "folder" ? vfsState.folders : vfsState.notes;
    return list.find(item => item.id === id) || null;
}

function findParentFolder(kind, id) {
    return vfsState.folders.find(folder =>
        folder.children.some(child => child.kind === kind && child.id === id)
    ) || null;
}

function detachFromParentFolder(kind, id) {
    vfsState.folders.forEach(folder => {
        folder.children = folder.children.filter(child => !(child.kind === kind && child.id === id));
    });
}

/* True when `folderId` is `ancestorId` itself or somewhere inside it */
function isFolderInsideFolder(folderId, ancestorId) {
    let current = getEntity("folder", folderId);
    let guard = 0;

    while (current && guard < 100) {
        if (current.id === ancestorId) return true;
        current = findParentFolder("folder", current.id);
        guard++;
    }
    return false;
}

/* Every folder and note nested (at any depth) inside a folder */
function collectFolderContents(folderId) {
    const result = { folders: [], notes: [] };
    const root = getEntity("folder", folderId);
    if (!root) return result;

    const stack = [root];
    while (stack.length) {
        const folder = stack.pop();
        folder.children.forEach(child => {
            if (child.kind === "note") {
                const note = getEntity("note", child.id);
                if (note) result.notes.push(note);
            } else {
                const sub = getEntity("folder", child.id);
                if (sub) {
                    result.folders.push(sub);
                    stack.push(sub);
                }
            }
        });
    }
    return result;
}

/* Puts a folder, a note or a game inside a folder. Returns true on success. */
function moveEntityIntoFolder(kind, id, targetFolderId) {
    if (!canBeInFolder(kind, id)) return false;

    const target = getEntity("folder", targetFolderId);
    const entity = getEntity(kind, id);
    if (!target || !entity) return false;

    // A folder can never go inside itself or inside one of its own sub-folders
    if (kind === "folder" && isFolderInsideFolder(targetFolderId, id)) return false;

    detachFromParentFolder(kind, id);
    target.children.push({ kind, id });
    entity.pinned = false;
    return true;
}

/* Takes a folder/note out of its parent folder and shows it on the desktop again */
function moveEntityToDesktop(kind, id) {
    const entity = getEntity(kind, id);
    if (!entity) return;

    detachFromParentFolder(kind, id);
    entity.pinned = true;
}

/* =========================================================
   CUSTOM OS NAME MODAL (NO BROWSER PROMPT / ALERT)
========================================================= */

function openNameModal({ title, description, initialValue = "", confirmLabel = "تایید" }) {
    return new Promise(resolve => {
        const modal = document.getElementById("pulseOsModal");
        const titleEl = document.getElementById("pulseModalTitle");
        const descEl = document.getElementById("pulseModalDesc");
        const inputEl = document.getElementById("pulseModalInput");
        const counterEl = document.getElementById("pulseModalCounter");
        const errorEl = document.getElementById("pulseModalError");
        const cancelBtn = document.getElementById("pulseModalCancelBtn");
        const confirmBtn = document.getElementById("pulseModalConfirmBtn");

        if (!modal || !inputEl || !cancelBtn || !confirmBtn) {
            resolve(null);
            return;
        }

        if (titleEl) titleEl.textContent = title;
        if (descEl) descEl.textContent = description;
        confirmBtn.textContent = confirmLabel;
        if (errorEl) errorEl.textContent = "";

        inputEl.value = initialValue;
        if (counterEl) counterEl.textContent = `${inputEl.value.length} / 28`;

        const updateCounter = () => {
            if (counterEl) counterEl.textContent = `${inputEl.value.length} / 28`;
            if (errorEl) errorEl.textContent = "";
        };

        const cleanup = result => {
            modal.classList.remove("is-open");
            modal.setAttribute("aria-hidden", "true");
            inputEl.removeEventListener("input", updateCounter);
            inputEl.removeEventListener("keydown", onKeyDown);
            cancelBtn.removeEventListener("click", onCancel);
            confirmBtn.removeEventListener("click", onConfirm);
            modal.removeEventListener("click", onBackdrop);
            resolve(result);
        };

        const submitValue = () => {
            const cleaned = sanitizeEntityName(inputEl.value, 28);
            if (!cleaned) {
                if (errorEl) {
                    errorEl.textContent = "نام نامعتبر است (۱ تا ۲۸ کاراکتر، فقط حروف، اعداد، فاصله، - و _).";
                }
                inputEl.focus();
                return;
            }
            cleanup(cleaned);
        };

        const onCancel = () => cleanup(null);
        const onConfirm = () => submitValue();
        const onBackdrop = e => {
            if (e.target === modal) cleanup(null);
        };
        const onKeyDown = e => {
            if (e.key === "Enter") {
                e.preventDefault();
                submitValue();
            } else if (e.key === "Escape") {
                e.preventDefault();
                cleanup(null);
            }
        };

        inputEl.addEventListener("input", updateCounter);
        inputEl.addEventListener("keydown", onKeyDown);
        cancelBtn.addEventListener("click", onCancel);
        confirmBtn.addEventListener("click", onConfirm);
        modal.addEventListener("click", onBackdrop);

        modal.classList.add("is-open");
        modal.setAttribute("aria-hidden", "false");
        setTimeout(() => {
            inputEl.focus();
            inputEl.select();
        }, 25);
    });
}

/* =========================================================
   DESKTOP GRID LAYOUT
   Icons fill a column from the top-left going down.
   When the column is full, the next icon starts the next column.
========================================================= */

/* Grid sizes. The phone grid is smaller so the icons stay compact. */
const DESKTOP_GRID_PC = {
    startX: 18,
    startY: 74,
    stepX: 104,
    stepY: 104,
    minX: 12,
    minY: 68,
    sideMargin: 18,
    taskbarHeight: 56,
    bottomMargin: 10,
    flowGap: 2
};

const DESKTOP_GRID_MOBILE = {
    startX: 8,
    startY: 62,
    stepX: 72,
    stepY: 86,
    minX: 4,
    minY: 56,
    sideMargin: 6,
    taskbarHeight: 52,
    bottomMargin: 8,
    flowGap: 2
};

function getGridMetrics() {
    return isMobileViewport() ? DESKTOP_GRID_MOBILE : DESKTOP_GRID_PC;
}

function getDesktopIcons() {
    return Array.from(document.querySelectorAll(".desktop-icon"));
}

function getIconKey(button) {
    return button.dataset.entityId || button.dataset.app;
}

/*
   NOTE: do NOT use `offsetParent === null` to check visibility here.
   Icons that have `position: fixed` always return null for offsetParent,
   which made selection and "Reset Icon Positions" skip every icon.
*/
function isIconRendered(button) {
    return button.getClientRects().length > 0;
}

function getIconSize(button) {
    return {
        w: button.offsetWidth || 90,
        h: button.offsetHeight || 88
    };
}

function hasValidPosition(pos) {
    return Boolean(pos) && typeof pos.x === "number" && typeof pos.y === "number";
}

function clampIconPosition(x, y, w, h) {
    const grid = getGridMetrics();

    const maxX = Math.max(grid.minX, window.innerWidth - w - grid.sideMargin);
    const maxY = Math.max(
        grid.startY,
        window.innerHeight - h - grid.taskbarHeight - grid.bottomMargin
    );

    return {
        x: Math.max(grid.minX, Math.min(x, maxX)),
        y: Math.max(grid.minY, Math.min(y, maxY))
    };
}

function getGridRowCount() {
    const grid = getGridMetrics();

    const usable =
        window.innerHeight -
        grid.taskbarHeight -
        grid.bottomMargin -
        grid.startY;

    return Math.max(1, Math.floor(usable / grid.stepY));
}

/* Slot number -> pixel position (column by column, top to bottom) */
function getGridSlot(index) {
    const grid = getGridMetrics();
    const rows = getGridRowCount();
    const col = Math.floor(index / rows);
    const row = index % rows;

    return {
        x: grid.startX + col * grid.stepX,
        y: grid.startY + row * grid.stepY
    };
}

function rectsOverlapWithGap(ax, ay, aw, ah, bx, by, bw, bh, gap) {
    return (
        ax < bx + bw + gap &&
        ax + aw + gap > bx &&
        ay < by + bh + gap &&
        ay + ah + gap > by
    );
}

function collidesWithAny(x, y, w, h, placedRects, gap) {
    return placedRects.some(r => rectsOverlapWithGap(x, y, w, h, r.x, r.y, r.w, r.h, gap));
}

/* Finds the closest free spot near (desiredX, desiredY) so icons never overlap */
function findFreeSlotNear(w, h, desiredX, desiredY, placedRects) {
    const base = clampIconPosition(desiredX, desiredY, w, h);

    if (!collidesWithAny(base.x, base.y, w, h, placedRects, ICON_SAFE_GAP)) {
        return base;
    }

    const step = 20;
    for (let radius = 1; radius <= 24; radius++) {
        const span = radius * step;
        const candidates = [
            { x: base.x + span, y: base.y },
            { x: base.x - span, y: base.y },
            { x: base.x, y: base.y + span },
            { x: base.x, y: base.y - span },
            { x: base.x + span, y: base.y + span },
            { x: base.x - span, y: base.y + span },
            { x: base.x + span, y: base.y - span },
            { x: base.x - span, y: base.y - span }
        ];

        for (const candidate of candidates) {
            const pos = clampIconPosition(candidate.x, candidate.y, w, h);
            if (!collidesWithAny(pos.x, pos.y, w, h, placedRects, ICON_SAFE_GAP)) {
                return pos;
            }
        }
    }

    return base;
}

function getDefaultOrderRank(button, domIndex) {
    const appIndex = DEFAULT_DESKTOP_ORDER.indexOf(button.dataset.app || "");
    return appIndex !== -1 ? appIndex : 1000 + domIndex;
}

function sortIconsByDefaultOrder(icons) {
    return icons
        .map((button, domIndex) => ({ button, rank: getDefaultOrderRank(button, domIndex) }))
        .sort((a, b) => a.rank - b.rank)
        .map(entry => entry.button);
}

function placeIcon(button, x, y) {
    button.style.position = "fixed";
    button.style.left = `${x}px`;
    button.style.top = `${y}px`;
    button.style.zIndex = "5";
}

function applyIconPositionsToDesktop() {
    // Switching between phone and PC size loads the matching saved layout
    if (iconPositionsMode !== getCurrentIconMode()) loadSavedIconPositions();

    const icons = sortIconsByDefaultOrder(getDesktopIcons().filter(isIconRendered));
    const placedRects = [];

    // Pass 1: icons the user moved by hand keep their saved position
    icons.forEach(button => {
        const saved = savedIconPositions[getIconKey(button)];
        if (!hasValidPosition(saved)) return;

        const { w, h } = getIconSize(button);
        const free = findFreeSlotNear(w, h, saved.x, saved.y, placedRects);

        placeIcon(button, free.x, free.y);
        placedRects.push({ x: free.x, y: free.y, w, h });
    });

    // Pass 2: every other icon takes the first free slot in the default flow
    let slotIndex = 0;
    icons.forEach(button => {
        if (hasValidPosition(savedIconPositions[getIconKey(button)])) return;

        const { w, h } = getIconSize(button);
        let slot = getGridSlot(slotIndex);

        while (slotIndex < 400 && collidesWithAny(slot.x, slot.y, w, h, placedRects, getGridMetrics().flowGap)) {
            slotIndex++;
            slot = getGridSlot(slotIndex);
        }
        slotIndex++;

        const pos = clampIconPosition(slot.x, slot.y, w, h);
        placeIcon(button, pos.x, pos.y);
        placedRects.push({ x: pos.x, y: pos.y, w, h });
    });

    syncDesktopSelectionVisuals();
}

function resetDesktopIconPositionsToDefault() {
    savedIconPositions = {};
    try {
        localStorage.removeItem(getIconPositionsStorageKey(iconPositionsMode));
    } catch (err) {
        /* Ignore storage errors */
    }
    applyIconPositionsToDesktop();
}

function syncDesktopSelectionVisuals() {
    getDesktopIcons().forEach(button => {
        const key = getIconKey(button);
        button.classList.toggle("is-selected", Boolean(key && selectedDesktopKeys.has(key)));
    });
}

/* =========================================================
   DRAG ICONS + DROP INTO FOLDER
   - Folders and notes can be dropped into a folder.
   - Apps (This PC, Terminal, games...) can never go into a folder;
     they just move to the closest free spot.
   - Dragging one of several selected icons moves the whole selection.
========================================================= */

let iconDragState = null;
let suppressIconClickUntil = 0;

/* What a desktop icon is: a user folder, a user note or a system app / game */
function getIconEntityRef(button) {
    if (button.dataset.entityType) {
        return { kind: button.dataset.entityType, id: button.dataset.entityId };
    }
    return { kind: "app", id: button.dataset.app };
}

/* Folders, notes and games can enter a folder. Level 1 apps cannot. */
function isDroppableIntoFolder(button) {
    const { kind, id } = getIconEntityRef(button);
    return canBeInFolder(kind, id);
}

function findFolderUnderPoint(clientX, clientY, excludedButtons) {
    const folderButtons = document.querySelectorAll('.desktop-icon[data-entity-type="folder"]');

    for (const folderBtn of folderButtons) {
        if (excludedButtons.has(folderBtn)) continue;

        const r = folderBtn.getBoundingClientRect();
        const inside =
            clientX >= r.left - 6 &&
            clientX <= r.right + 6 &&
            clientY >= r.top - 6 &&
            clientY <= r.bottom + 6;

        if (inside) return folderBtn;
    }
    return null;
}

function clearDropTargetHighlight() {
    document.querySelectorAll(".desktop-icon.drop-target-hover").forEach(el => {
        el.classList.remove("drop-target-hover");
    });
}

function moveDesktopIconsIntoFolder(buttons, folderBtn) {
    const folderId = folderBtn?.dataset.entityId;
    if (!folderId) return;

    buttons.forEach(button => {
        const { kind, id } = getIconEntityRef(button);
        if (moveEntityIntoFolder(kind, id, folderId)) {
            selectedDesktopKeys.delete(getIconKey(button));
        }
    });

    saveVfsState();
    renderPinnedDesktopIcons();
}

/* Drops the dragged icons on the nearest free spot and remembers the position */
function dropIconsOnFreeSlots(members) {
    const movingSet = new Set(members.map(m => m.button));

    const placedRects = getDesktopIcons()
        .filter(button => !movingSet.has(button) && isIconRendered(button))
        .map(button => {
            const r = button.getBoundingClientRect();
            return { x: r.left, y: r.top, w: r.width, h: r.height };
        });

    members.forEach(({ button, originLeft, originTop }) => {
        const { w, h } = getIconSize(button);
        const rawX = parseFloat(button.style.left);
        const rawY = parseFloat(button.style.top);

        const resolved = findFreeSlotNear(
            w,
            h,
            Number.isNaN(rawX) ? originLeft : rawX,
            Number.isNaN(rawY) ? originTop : rawY,
            placedRects
        );

        placeIcon(button, resolved.x, resolved.y);
        placedRects.push({ x: resolved.x, y: resolved.y, w, h });
        savedIconPositions[getIconKey(button)] = { x: resolved.x, y: resolved.y };
    });

    saveIconPositions();
}

function triggerDesktopIconOpen(button) {
    const entityType = button.dataset.entityType;
    const entityId = button.dataset.entityId;

    if (entityType === "folder" && entityId) {
        openFolderViewer(entityId);
        return;
    }
    if (entityType === "note" && entityId) {
        openNoteEditor(entityId);
        return;
    }

    const app = button.dataset.app;
    if (app && typeof openWindow === "function") {
        openWindow(app);
    }
}

function bindDesktopIconEvents(button) {
    if (button.dataset.boundDrag === "true") return;
    button.dataset.boundDrag = "true";

    button.addEventListener("pointerdown", e => {
        if (e.pointerType === "mouse" && e.button !== 0) return;

        const key = getIconKey(button);
        const additive = e.ctrlKey || e.metaKey;

        // With a mouse, pressing an unselected icon selects only that icon.
        // With a finger, selecting happens in "selection mode" (see the click handler).
        if (e.pointerType === "mouse" && !additive && !selectedDesktopKeys.has(key)) {
            selectedDesktopKeys.clear();
            selectedDesktopKeys.add(key);
            syncDesktopSelectionVisuals();
        }

        // Dragging a selected icon drags the whole selection
        const draggedButtons = selectedDesktopKeys.has(key)
            ? getDesktopIcons().filter(b => selectedDesktopKeys.has(getIconKey(b)) && isIconRendered(b))
            : [button];

        iconDragState = {
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            moved: false,
            hoverFolderBtn: null,
            obstacles: [],
            lastDelta: { dx: 0, dy: 0 },
            members: draggedButtons.map(b => {
                const rect = b.getBoundingClientRect();
                return { button: b, originLeft: rect.left, originTop: rect.top };
            })
        };
    });

    button.addEventListener("click", e => {
        if (performance.now() < suppressIconClickUntil) return;

        const key = getIconKey(button);

        // Ctrl+click toggles selection
        if (e.ctrlKey || e.metaKey) {
            toggleDesktopSelection(key);
            return;
        }

        if (isMobileViewport()) {
            // Selection mode: once something is selected, taps select / unselect
            if (selectedDesktopKeys.size > 0) {
                toggleDesktopSelection(key);
                return;
            }

            triggerDesktopIconOpen(button);
            return;
        }

        // A plain click (no drag) on one of several selected icons selects just that icon
        selectedDesktopKeys.clear();
        selectedDesktopKeys.add(key);
        syncDesktopSelectionVisuals();
    });

    button.addEventListener("dblclick", () => {
        triggerDesktopIconOpen(button);
    });

    button.addEventListener("keydown", e => {
        if (e.key === "Enter") {
            e.preventDefault();
            triggerDesktopIconOpen(button);
        }
    });
}

function toggleDesktopSelection(key) {
    if (selectedDesktopKeys.has(key)) selectedDesktopKeys.delete(key);
    else selectedDesktopKeys.add(key);
    syncDesktopSelectionVisuals();
}

/* =========================================================
   DRAG COLLISION
   A dragged icon can never enter another icon. When it touches one it
   stops right at its edge (and slides along it), so the user cannot
   drop it on top of anything.
   The only exception: a folder/note may enter the folder under the cursor.
========================================================= */

/* How much (px²) the dragged icons overlap the icons in their way */
function getDragOverlapArea(members, dx, dy, obstacles, hoverFolderBtn) {
    let total = 0;

    members.forEach(({ button, originLeft, originTop }) => {
        const { w, h } = getIconSize(button);
        const pos = clampIconPosition(originLeft + dx, originTop + dy, w, h);
        const canEnterFolder = isDroppableIntoFolder(button);

        obstacles.forEach(o => {
            if (canEnterFolder && o.button === hoverFolderBtn) return;

            const overlapW = Math.min(pos.x + w, o.x + o.w + ICON_SAFE_GAP) - Math.max(pos.x, o.x - ICON_SAFE_GAP);
            const overlapH = Math.min(pos.y + h, o.y + o.h + ICON_SAFE_GAP) - Math.max(pos.y, o.y - ICON_SAFE_GAP);

            if (overlapW > 0 && overlapH > 0) total += overlapW * overlapH;
        });
    });

    return total;
}

/*
   Moves from `from` towards `to` in small steps and stops at the last
   position that is still allowed.
   A position is allowed when nothing overlaps. If the icon already starts
   inside something, it may only move in ways that do not overlap more.
*/
function walkDragDelta(from, to, isAcceptable) {
    const distance = Math.hypot(to.dx - from.dx, to.dy - from.dy);
    const steps = Math.max(1, Math.ceil(distance / 4));
    let best = from;

    for (let i = 1; i <= steps; i++) {
        const candidate = {
            dx: from.dx + ((to.dx - from.dx) * i) / steps,
            dy: from.dy + ((to.dy - from.dy) * i) / steps
        };
        if (!isAcceptable(candidate)) break;
        best = candidate;
    }
    return best;
}

/* Returns the allowed position closest to where the mouse wants the icons to be */
function resolveDragDelta(state, wanted, hoverFolderBtn) {
    const areaOf = d => getDragOverlapArea(state.members, d.dx, d.dy, state.obstacles, hoverFolderBtn);
    const lastArea = areaOf(state.lastDelta);

    const isAcceptable = d => {
        const area = areaOf(d);
        return area === 0 || (lastArea > 0 && area <= lastArea);
    };

    const last = state.lastDelta;

    // 1) straight to the mouse, 2) slide along X then Y, 3) slide along Y then X
    const straight = walkDragDelta(last, wanted, isAcceptable);

    const xFirst = walkDragDelta(last, { dx: wanted.dx, dy: last.dy }, isAcceptable);
    const xThenY = walkDragDelta(xFirst, { dx: xFirst.dx, dy: wanted.dy }, isAcceptable);

    const yFirst = walkDragDelta(last, { dx: last.dx, dy: wanted.dy }, isAcceptable);
    const yThenX = walkDragDelta(yFirst, { dx: wanted.dx, dy: yFirst.dy }, isAcceptable);

    const distanceToWanted = d => Math.hypot(wanted.dx - d.dx, wanted.dy - d.dy);

    return [straight, xThenY, yThenX].reduce((best, d) =>
        distanceToWanted(d) < distanceToWanted(best) ? d : best
    );
}

document.addEventListener("pointermove", e => {
    if (!iconDragState || e.pointerId !== iconDragState.pointerId) return;

    const state = iconDragState;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;

    if (!state.moved && Math.hypot(dx, dy) < 6) return;

    if (!state.moved) {
        state.moved = true;

        // Remember every icon that is in the way (the dragged ones are excluded)
        const draggedSet = new Set(state.members.map(m => m.button));
        state.obstacles = getDesktopIcons()
            .filter(button => !draggedSet.has(button) && isIconRendered(button))
            .map(button => {
                const r = button.getBoundingClientRect();
                return { button, x: r.left, y: r.top, w: r.width, h: r.height };
            });

        state.members.forEach(({ button, originLeft, originTop }) => {
            button.style.position = "fixed";
            button.style.left = `${originLeft}px`;
            button.style.top = `${originTop}px`;
            button.style.zIndex = "35";
        });
        document.body.classList.add("no-select");
    }

    // Which folder is under the mouse? (only matters if something can enter it)
    clearDropTargetHighlight();
    state.hoverFolderBtn = null;

    if (state.members.some(m => isDroppableIntoFolder(m.button))) {
        const excluded = new Set(state.members.map(m => m.button));
        const folderCandidate = findFolderUnderPoint(e.clientX, e.clientY, excluded);

        if (folderCandidate) {
            folderCandidate.classList.add("drop-target-hover");
            state.hoverFolderBtn = folderCandidate;
        }
    }

    // Move as far as the collision rules allow
    const wanted = { dx, dy };
    const allowed = resolveDragDelta(state, wanted, state.hoverFolderBtn);
    const isBlocked = Math.hypot(wanted.dx - allowed.dx, wanted.dy - allowed.dy) > 1;

    state.lastDelta = allowed;

    state.members.forEach(({ button, originLeft, originTop }) => {
        const { w, h } = getIconSize(button);
        const pos = clampIconPosition(originLeft + allowed.dx, originTop + allowed.dy, w, h);

        button.style.left = `${pos.x}px`;
        button.style.top = `${pos.y}px`;
        button.classList.toggle("is-drag-blocked", isBlocked);
    });
});

function finishIconDrag() {
    if (!iconDragState) return;

    const state = iconDragState;
    iconDragState = null;

    clearDropTargetHighlight();
    if (!state.moved) return;

    suppressIconClickUntil = performance.now() + 150;
    document.body.classList.remove("no-select");
    state.members.forEach(({ button }) => {
        button.style.zIndex = "5";
        button.classList.remove("is-drag-blocked");
    });

    if (!state.hoverFolderBtn) {
        dropIconsOnFreeSlots(state.members);
        return;
    }

    // Folders/notes go inside the folder, apps just stay on the desktop
    const droppable = state.members.filter(m => isDroppableIntoFolder(m.button));
    const staying = state.members.filter(m => !isDroppableIntoFolder(m.button));

    if (staying.length) dropIconsOnFreeSlots(staying);
    moveDesktopIconsIntoFolder(droppable.map(m => m.button), state.hoverFolderBtn);
}

document.addEventListener("pointerup", e => {
    if (iconDragState && e.pointerId === iconDragState.pointerId) finishIconDrag();
});

document.addEventListener("pointercancel", e => {
    if (iconDragState && e.pointerId === iconDragState.pointerId) finishIconDrag();
});

/* =========================================================
   DESKTOP ICON RENDERING (USER FOLDERS & NOTES)
========================================================= */

let renderedDynamicKeys = new Set();

function renderPinnedDesktopIcons(animateId = null) {
    const container = document.getElementById("desktopIconsContainer");
    if (!container) return;

    container.querySelectorAll(".dynamic-pinned-icon").forEach(el => el.remove());

    const visibleItems = [
        ...vfsState.folders
            .filter(f => f.pinned !== false)
            .map(entity => ({ type: "folder", entity, emoji: "📂", glow: "gold-glow" })),
        ...vfsState.notes
            .filter(n => n.pinned !== false)
            .map(entity => ({ type: "note", entity, emoji: "📝", glow: "cyan-glow" }))
    ];

    const nextKeys = new Set();

    visibleItems.forEach(({ type, entity, emoji, glow }) => {
        nextKeys.add(entity.id);

        let animClass = "";
        if (animateId === entity.id) animClass = "pulse-anim-restore";
        else if (!renderedDynamicKeys.has(entity.id)) animClass = "pulse-anim-enter";

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `desktop-icon dynamic-pinned-icon ${animClass}`.trim();
        btn.dataset.entityType = type;
        btn.dataset.entityId = entity.id;
        btn.innerHTML = `
            <div class="app-icon-box ${glow}" style="display:grid;place-items:center;font-size:20px;">${emoji}</div>
            <span>${escapeHtml(entity.name)}</span>
        `;

        bindDesktopIconEvents(btn);
        container.appendChild(btn);
    });

    renderedDynamicKeys = nextKeys;

    // Forget selected icons that no longer exist
    const aliveKeys = new Set(getDesktopIcons().map(getIconKey));
    selectedDesktopKeys.forEach(key => {
        if (!aliveKeys.has(key)) selectedDesktopKeys.delete(key);
    });

    syncSystemIconsInsideFolders();
    applyIconPositionsToDesktop();
    renderExplorerViews();
}

/* A game that lives inside a folder is hidden from the desktop */
function syncSystemIconsInsideFolders() {
    document.querySelectorAll(".desktop-icon[data-app]").forEach(button => {
        const isInsideFolder = Boolean(findParentFolder("app", button.dataset.app));
        button.classList.toggle("is-in-folder", isInsideFolder);
    });
}

/* Updates only the label of one icon (used while typing a note name) */
function refreshDesktopIconLabel(entityId, name) {
    const label = document.querySelector(`.desktop-icon[data-entity-id="${entityId}"] > span`);
    if (label) label.textContent = name;
}

document.querySelectorAll(".desktop-icon").forEach(bindDesktopIconEvents);

window.addEventListener("load", () => {
    // Fonts can change label wrapping, so lay the icons out once more
    applyIconPositionsToDesktop();
});

// Rotating the phone changes the grid
window.addEventListener("orientationchange", () => {
    setTimeout(applyIconPositionsToDesktop, 250);
});

/* =========================================================
   WINDOWS-STYLE BLUE SELECTION MARQUEE (DESKTOP)
========================================================= */

const marqueeEl = document.getElementById("pulseSelectionMarquee");
let marqueeState = null;

/* Clicking inside any of these must never start a marquee */
const MARQUEE_BLOCKERS = [
    ".app-window",
    ".taskbar",
    ".start-menu",
    ".desktop-icon",
    "#pulseContextMenu",
    "#pulseOsModal",
    ".pulse-guide",
    ".pulse-f11-backdrop",
    ".pulse-entry",
    ".shutdown-overlay",
    "input",
    "textarea",
    "select",
    "button"
].join(", ");

document.addEventListener("pointerdown", e => {
    if (!marqueeEl) return;
    if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 2) return;

    const target = e.target;

    // Clicking a window or the taskbar takes focus away from the desktop icons
    if (e.button === 0 && target.closest(".app-window, .taskbar, .start-menu")) {
        if (selectedDesktopKeys.size) {
            selectedDesktopKeys.clear();
            syncDesktopSelectionVisuals();
        }
        return;
    }

    if (target.closest(MARQUEE_BLOCKERS)) return;

    const additive = e.ctrlKey || e.metaKey;

    marqueeState = {
        pointerId: e.pointerId,
        button: e.button,
        startX: e.clientX,
        startY: e.clientY,
        active: false,
        baseSelection: additive ? new Set(selectedDesktopKeys) : new Set()
    };

    // Plain press on the empty desktop clears the selection
    if (e.button === 0 && !additive) {
        selectedDesktopKeys.clear();
        syncDesktopSelectionVisuals();
    }
});

document.addEventListener("pointermove", e => {
    if (!marqueeState || !marqueeEl || e.pointerId !== marqueeState.pointerId) return;

    const dx = e.clientX - marqueeState.startX;
    const dy = e.clientY - marqueeState.startY;

    if (!marqueeState.active && Math.hypot(dx, dy) < 6) return;

    if (!marqueeState.active) {
        marqueeState.active = true;
        marqueeEl.style.display = "block";
        document.body.classList.add("no-select");

        // A moving finger is a selection, not a long-press
        cancelLongPress();
    }

    const left = Math.min(marqueeState.startX, e.clientX);
    const top = Math.min(marqueeState.startY, e.clientY);
    const width = Math.abs(dx);
    const height = Math.abs(dy);

    marqueeEl.style.left = `${left}px`;
    marqueeEl.style.top = `${top}px`;
    marqueeEl.style.width = `${width}px`;
    marqueeEl.style.height = `${height}px`;

    // Selection = what was selected before (Ctrl) + every icon touched by the box
    const boxRight = left + width;
    const boxBottom = top + height;
    const nextSelection = new Set(marqueeState.baseSelection);

    getDesktopIcons().forEach(button => {
        if (!isIconRendered(button)) return;

        const r = button.getBoundingClientRect();
        const touches = r.left < boxRight && r.right > left && r.top < boxBottom && r.bottom > top;
        const key = getIconKey(button);

        if (touches && key) nextSelection.add(key);
    });

    selectedDesktopKeys = nextSelection;
    syncDesktopSelectionVisuals();
});

function finishMarquee() {
    if (!marqueeState || !marqueeEl) return;

    const wasDragging = marqueeState.active;
    const dragButton = marqueeState.button;
    marqueeState = null;

    if (!wasDragging) return;

    marqueeEl.style.display = "none";
    marqueeEl.style.width = "0px";
    marqueeEl.style.height = "0px";
    document.body.classList.remove("no-select");

    // A right-button drag must not open the context menu when it ends
    if (dragButton === 2) {
        suppressNextContextMenu = true;
        setTimeout(() => {
            suppressNextContextMenu = false;
        }, 80);
    }
}

document.addEventListener("pointerup", finishMarquee);
document.addEventListener("pointercancel", finishMarquee);

/* Delete key sends the selected desktop folders/notes to the Recycle Bin */
document.addEventListener("keydown", e => {
    if (e.key !== "Delete") return;
    if (e.target.closest?.("input, textarea, select, [contenteditable='true']")) return;
    if (selectedDesktopKeys.size === 0) return;

    // Only user folders and notes can be deleted (apps and games never can)
    Array.from(selectedDesktopKeys).forEach(key => {
        if (getEntity("folder", key)) moveUserEntityToTrash("folder", key);
        else if (getEntity("note", key)) moveUserEntityToTrash("note", key);
    });
});

/* =========================================================
   SHARED EXPLORER HELPERS (THIS PC + FOLDER VIEWER)
========================================================= */

/* Builds one icon tile (Windows "Medium icons" look) */
function buildExplorerTileHtml(item, isSelected) {
    return `
        <div class="ex-item ${isSelected ? "is-selected" : ""}"
             data-ek="${item.kind}:${item.id}"
             data-ctx-kind="${item.kind}"
             data-ctx-id="${item.id}"
             title="${escapeHtml(item.name)}">
            <span class="ex-item-icon">${item.icon}</span>
            <span class="ex-item-name">${escapeHtml(item.name)}</span>
            <span class="ex-item-sub">${escapeHtml(item.detail)}</span>
        </div>
    `;
}

/* Opens whatever an explorer item points to */
function openExplorerEntity(kind, id) {
    if (kind === "folder") openFolderViewer(id);
    else if (kind === "note") openNoteEditor(id);
    else if (kind === "system-app" && typeof openWindow === "function") openWindow(id);
}

/*
   Click / double-click selection behaviour shared by both explorer windows.
   `selection` is a Set of "kind:id" keys.
*/
function bindExplorerSelection(container, selection, onChange) {
    container.addEventListener("click", e => {
        const tile = e.target.closest("[data-ek]");

        if (!tile) {
            if (selection.size) {
                selection.clear();
                onChange();
            }
            return;
        }

        const key = tile.dataset.ek;

        if (e.ctrlKey || e.metaKey) {
            if (selection.has(key)) selection.delete(key);
            else selection.add(key);
            onChange();
            return;
        }

        if (isMobileViewport()) {
            // Nothing selected -> a tap opens the item.
            // Something selected (selection mode) -> a tap selects / unselects.
            if (selection.size === 0) {
                openExplorerEntity(tile.dataset.ctxKind, tile.dataset.ctxId);
            } else {
                if (selection.has(key)) selection.delete(key);
                else selection.add(key);
                onChange();
            }
            return;
        }

        selection.clear();
        selection.add(key);
        onChange();
    });

    container.addEventListener("dblclick", e => {
        if (isMobileViewport()) return;

        const tile = e.target.closest("[data-ek]");
        if (!tile) return;
        openExplorerEntity(tile.dataset.ctxKind, tile.dataset.ctxId);
    });
}

function syncExplorerSelectionVisuals(container, selection) {
    container.querySelectorAll("[data-ek]").forEach(tile => {
        tile.classList.toggle("is-selected", selection.has(tile.dataset.ek));
    });
}

/* "system-app:game-snake" -> { kind: "app", id: "game-snake" } */
function parseExplorerKey(key) {
    const [kind, ...rest] = key.split(":");
    return { kind: kind === "system-app" ? "app" : kind, id: rest.join(":") };
}

/* Selected entities that pass `rule` (canBeInFolder or canBeDeleted) */
function getSelectedEntities(selection, rule) {
    const list = [];

    selection.forEach(key => {
        const { kind, id } = parseExplorerKey(key);
        if (rule(kind, id) && getEntity(kind, id)) {
            list.push({ kind, id });
        }
    });
    return list;
}

/* Folders and notes: can be renamed and deleted */
function getSelectedUserEntities(selection) {
    return getSelectedEntities(selection, canBeDeleted);
}

/* Folders, notes and games: can be moved in and out of folders */
function getSelectedMovableEntities(selection) {
    return getSelectedEntities(selection, canBeInFolder);
}

/* Re-draws every explorer-like view that is currently showing user data */
function renderExplorerViews() {
    renderThisPcExplorer();
    if (document.getElementById("window-folder-viewer")?.classList.contains("open")) {
        renderFolderViewer();
    }
}

/* =========================================================
   THIS PC — WINDOWS FILE EXPLORER STYLE
   Command bar, address bar + search, navigation pane,
   grouped icons or details view, status bar.
========================================================= */

const thisPcVerticalList = document.getElementById("thisPcVerticalList");
const thisPcSidebar = document.getElementById("thisPcSidebar");
const thisPcPathLabel = document.getElementById("thisPcPathLabel");
const thisPcStatusBar = document.getElementById("thisPcStatusBar");
const thisPcFilterInput = document.getElementById("thisPcFilterInput");
const thisPcViewToggleBtn = document.getElementById("thisPcViewToggleBtn");
const openPcPropertiesFromBtn = document.getElementById("openPcPropertiesFromBtn");
const thisPcNewFolderBtn = document.getElementById("thisPcNewFolderBtn");
const thisPcNewNoteBtn = document.getElementById("thisPcNewNoteBtn");
const thisPcRenameBtn = document.getElementById("thisPcRenameBtn");
const thisPcDeleteBtn = document.getElementById("thisPcDeleteBtn");

const EXPLORER_SECTIONS = [
    { id: "folders", title: "Folders", icon: "📂" },
    { id: "notes", title: "Notes", icon: "📝" },
    { id: "apps", title: "Apps", icon: "🖥️" },
    { id: "games", title: "Games", icon: "🎮" }
];

let thisPcSection = "all";
let thisPcViewMode = "icons";
const selectedExplorerKeys = new Set();

/* Everything This PC can show, as one flat list */
function getExplorerItems() {
    const items = [];

    vfsState.folders.forEach(folder => {
        const parent = findParentFolder("folder", folder.id);
        items.push({
            section: "folders",
            kind: "folder",
            id: folder.id,
            icon: "📂",
            name: folder.name,
            type: "File folder",
            detail: pluralItems(folder.children.length),
            location: parent ? parent.name : "Desktop",
            modified: ""
        });
    });

    vfsState.notes.forEach(note => {
        const parent = findParentFolder("note", note.id);
        const chars = (note.content || "").length;
        items.push({
            section: "notes",
            kind: "note",
            id: note.id,
            icon: "📝",
            name: `${note.name}.txt`,
            type: "Text Document",
            detail: `${chars} chars`,
            location: parent ? parent.name : "Desktop",
            modified: note.updatedAt || ""
        });
    });

    SYSTEM_APPS_LIST.forEach(app => {
        const parent = findParentFolder("app", app.id);
        items.push({
            section: app.group === "game" ? "games" : "apps",
            kind: "system-app",
            id: app.id,
            icon: app.icon,
            name: app.label,
            type: "Application",
            detail: app.group === "game" ? "Game" : "System app",
            location: parent ? parent.name : "System",
            modified: ""
        });
    });

    return items;
}

function renderThisPcSidebar(allItems) {
    if (!thisPcSidebar) return;

    const countOf = sectionId => allItems.filter(item => item.section === sectionId).length;

    const rowsHtml = [
        { id: "all", title: "This PC", icon: "🖥️", count: allItems.length },
        ...EXPLORER_SECTIONS.map(s => ({ ...s, count: countOf(s.id) }))
    ]
        .map(row => `
            <button type="button" class="ex-side-item ${thisPcSection === row.id ? "is-active" : ""}" data-section="${row.id}">
                <span class="ex-side-icon">${row.icon}</span>
                <span class="ex-side-label">${row.title}</span>
                <span class="ex-side-count">${row.count}</span>
            </button>
        `)
        .join("");

    thisPcSidebar.innerHTML = `
        <div class="ex-side-title">Quick access</div>
        ${rowsHtml}
        <div class="ex-side-divider"></div>
        <button type="button" class="ex-side-item" data-section="recycle-bin">
            <span class="ex-side-icon">🗑️</span>
            <span class="ex-side-label">Recycle Bin</span>
            <span class="ex-side-count">${vfsState.trash.length}</span>
        </button>
    `;
}

function buildExplorerDetailsHtml(items) {
    const rows = items
        .map(item => `
            <div class="ex-row ${selectedExplorerKeys.has(`${item.kind}:${item.id}`) ? "is-selected" : ""}"
                 data-ek="${item.kind}:${item.id}"
                 data-ctx-kind="${item.kind}"
                 data-ctx-id="${item.id}">
                <span class="ex-cell ex-cell-name"><span class="ex-row-icon">${item.icon}</span>${escapeHtml(item.name)}</span>
                <span class="ex-cell">${escapeHtml(item.type)}</span>
                <span class="ex-cell">${escapeHtml(item.detail)}</span>
                <span class="ex-cell ex-hide-small">${escapeHtml(item.location)}</span>
                <span class="ex-cell ex-hide-small">${escapeHtml(item.modified)}</span>
            </div>
        `)
        .join("");

    return `
        <div class="ex-details">
            <div class="ex-row ex-row-head">
                <span class="ex-cell ex-cell-name">Name</span>
                <span class="ex-cell">Type</span>
                <span class="ex-cell">Details</span>
                <span class="ex-cell ex-hide-small">Location</span>
                <span class="ex-cell ex-hide-small">Modified</span>
            </div>
            ${rows}
        </div>
    `;
}

function renderThisPcExplorer() {
    if (!thisPcVerticalList) return;

    const allItems = getExplorerItems();
    const query = (thisPcFilterInput?.value || "").trim().toLowerCase();

    renderThisPcSidebar(allItems);

    // Remove selections that point to deleted items
    const aliveKeys = new Set(allItems.map(item => `${item.kind}:${item.id}`));
    selectedExplorerKeys.forEach(key => {
        if (!aliveKeys.has(key)) selectedExplorerKeys.delete(key);
    });

    const visible = allItems.filter(item => {
        if (thisPcSection !== "all" && item.section !== thisPcSection) return false;
        if (!query) return true;
        return item.name.toLowerCase().includes(query) || item.type.toLowerCase().includes(query);
    });

    if (thisPcPathLabel) {
        const section = EXPLORER_SECTIONS.find(s => s.id === thisPcSection);
        thisPcPathLabel.textContent = section ? `This PC  ›  ${section.title}` : "This PC";
    }

    if (thisPcViewToggleBtn) {
        thisPcViewToggleBtn.textContent = thisPcViewMode === "icons" ? "☰ Details" : "▦ Icons";
    }

    if (visible.length === 0) {
        thisPcVerticalList.innerHTML = `<div class="ex-empty" dir="rtl">موردی با این عبارت پیدا نشد.</div>`;
    } else if (thisPcViewMode === "details") {
        thisPcVerticalList.innerHTML = buildExplorerDetailsHtml(visible);
    } else {
        // Icons view: one group per section, like "Folders" / "Devices and drives" in Windows
        thisPcVerticalList.innerHTML = EXPLORER_SECTIONS
            .map(section => {
                const sectionItems = visible.filter(item => item.section === section.id);
                if (sectionItems.length === 0) return "";

                const tiles = sectionItems
                    .map(item => buildExplorerTileHtml(item, selectedExplorerKeys.has(`${item.kind}:${item.id}`)))
                    .join("");

                return `
                    <div class="ex-group-title">${section.title} <span>(${sectionItems.length})</span></div>
                    <div class="ex-grid">${tiles}</div>
                `;
            })
            .join("");
    }

    updateThisPcStatusBar(visible.length);
}

function updateThisPcStatusBar(visibleCount) {
    if (!thisPcStatusBar) return;

    const selected = selectedExplorerKeys.size;
    thisPcStatusBar.textContent = selected
        ? `${pluralItems(visibleCount)}   |   ${selected} selected`
        : pluralItems(visibleCount);

    const hasUserSelection = getSelectedUserEntities(selectedExplorerKeys).length > 0;
    if (thisPcRenameBtn) thisPcRenameBtn.disabled = !(hasUserSelection && selected === 1);
    if (thisPcDeleteBtn) thisPcDeleteBtn.disabled = !hasUserSelection;
}

if (thisPcVerticalList) {
    bindExplorerSelection(thisPcVerticalList, selectedExplorerKeys, () => {
        syncExplorerSelectionVisuals(thisPcVerticalList, selectedExplorerKeys);
        updateThisPcStatusBar(thisPcVerticalList.querySelectorAll("[data-ek]").length);
    });
}

if (thisPcSidebar) {
    thisPcSidebar.addEventListener("click", e => {
        const row = e.target.closest("[data-section]");
        if (!row) return;

        if (row.dataset.section === "recycle-bin") {
            if (typeof openWindow === "function") openWindow("recycle-bin");
            return;
        }

        thisPcSection = row.dataset.section;
        renderThisPcExplorer();
    });
}

thisPcFilterInput?.addEventListener("input", () => renderThisPcExplorer());

thisPcViewToggleBtn?.addEventListener("click", () => {
    thisPcViewMode = thisPcViewMode === "icons" ? "details" : "icons";
    renderThisPcExplorer();
});

openPcPropertiesFromBtn?.addEventListener("click", () => {
    if (typeof openWindow === "function") openWindow("pc-properties");
});

thisPcNewFolderBtn?.addEventListener("click", () => createNewFolderInteractive());
thisPcNewNoteBtn?.addEventListener("click", () => createNewNoteInteractive());

thisPcRenameBtn?.addEventListener("click", () => {
    const [entity] = getSelectedUserEntities(selectedExplorerKeys);
    if (entity) renameUserEntity(entity.kind, entity.id);
});

thisPcDeleteBtn?.addEventListener("click", () => {
    getSelectedUserEntities(selectedExplorerKeys).forEach(({ kind, id }) => {
        moveUserEntityToTrash(kind, id);
    });
});

/* =========================================================
   CREATING FOLDERS & NOTES
   `parentFolderId` is set when they are created inside a folder.
========================================================= */

async function createNewFolderInteractive(parentFolderId = null) {
    const validName = await openNameModal({
        title: "ساخت فولدر جدید",
        description: parentFolderId
            ? "نام فولدر را وارد کنید تا داخل همین فولدر ساخته شود (حداکثر ۲۸ کاراکتر)."
            : "نام فولدر را وارد کنید تا بلافاصله روی دسکتاپ ظاهر شود (حداکثر ۲۸ کاراکتر).",
        initialValue: "New Folder",
        confirmLabel: "ایجاد فولدر"
    });
    if (!validName) return;

    const folder = {
        id: generateId("folder"),
        name: validName,
        pinned: !parentFolderId,
        children: []
    };

    vfsState.folders.push(folder);
    if (parentFolderId) {
        getEntity("folder", parentFolderId)?.children.push({ kind: "folder", id: folder.id });
    }

    saveVfsState();
    renderPinnedDesktopIcons(folder.id);
}

async function createNewNoteInteractive(parentFolderId = null) {
    const validName = await openNameModal({
        title: "ساخت نوت جدید",
        description: "نام فایل نوت را وارد کنید تا ساخته و باز شود (حداکثر ۲۸ کاراکتر).",
        initialValue: "New Note",
        confirmLabel: "ساخت و باز کردن"
    });
    if (!validName) return;

    const note = {
        id: generateId("note"),
        name: validName,
        content: "",
        pinned: !parentFolderId,
        updatedAt: getTimeLabel()
    };

    vfsState.notes.push(note);
    if (parentFolderId) {
        getEntity("folder", parentFolderId)?.children.push({ kind: "note", id: note.id });
    }

    saveVfsState();
    renderPinnedDesktopIcons(note.id);
    openNoteEditor(note.id);
}

/* =========================================================
   NOTE EDITOR
========================================================= */

function updateNoteMetricsDisplay() {
    const contentEl = document.getElementById("noteContentInput");
    const metricsEl = document.getElementById("noteMetricsBadge");
    if (!contentEl || !metricsEl) return;

    const text = contentEl.value || "";
    const chars = text.length;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    metricsEl.textContent = `${chars} chars • ${words} words`;
}

function openNoteEditor(noteId) {
    const note = getEntity("note", noteId);
    if (!note) return;

    activeNoteId = note.id;

    const titleEl = document.getElementById("noteEditorWindowTitle");
    const nameInput = document.getElementById("noteNameInput");
    const contentInput = document.getElementById("noteContentInput");

    if (titleEl) titleEl.textContent = `${note.name}.txt`;
    if (nameInput) nameInput.value = note.name;
    if (contentInput) contentInput.value = note.content || "";
    updateNoteMetricsDisplay();

    if (typeof openWindow === "function") {
        openWindow("note-editor");
    }
}

function persistActiveNoteChanges() {
    if (!activeNoteId) return;

    const note = getEntity("note", activeNoteId);
    if (!note) return;

    const nameInput = document.getElementById("noteNameInput");
    const contentInput = document.getElementById("noteContentInput");
    const titleEl = document.getElementById("noteEditorWindowTitle");
    const badgeEl = document.getElementById("noteAutoSaveBadge");

    if (contentInput) {
        note.content = contentInput.value;
    }

    if (nameInput) {
        const cleaned = sanitizeEntityName(nameInput.value, 28);
        if (cleaned) {
            note.name = cleaned;
            if (titleEl) titleEl.textContent = `${note.name}.txt`;
            refreshDesktopIconLabel(note.id, note.name);
        }
    }

    note.updatedAt = getTimeLabel();
    saveVfsState();
    updateNoteMetricsDisplay();
    renderExplorerViews();

    if (badgeEl) {
        badgeEl.textContent = `● SAVED (${note.updatedAt})`;
        badgeEl.style.color = "#34d399";
    }
}

document.getElementById("noteContentInput")?.addEventListener("input", persistActiveNoteChanges);
document.getElementById("noteNameInput")?.addEventListener("input", persistActiveNoteChanges);

/* =========================================================
   FOLDER VIEWER (EXPLORER STYLE)
   Only folders and notes can live inside a folder.
========================================================= */

const selectedFolderKeys = new Set();

function openFolderViewer(folderId) {
    const folder = getEntity("folder", folderId);
    if (!folder) return;

    if (activeFolderId !== folder.id) {
        selectedFolderKeys.clear();
    }
    activeFolderId = folder.id;

    renderFolderViewer();

    if (typeof openWindow === "function") {
        openWindow("folder-viewer");
    }
}

/* Folder chain from the top-most parent down to this folder (for the address bar) */
function getFolderChain(folder) {
    const chain = [];
    let current = folder;
    let guard = 0;

    while (current && guard < 50) {
        chain.unshift(current);
        current = findParentFolder("folder", current.id);
        guard++;
    }
    return chain;
}

/* Notes and folders that can still be added into `folder` */
function getAddableTargets(folder) {
    const targets = [];

    vfsState.notes.forEach(note => {
        if (folder.children.some(c => c.kind === "note" && c.id === note.id)) return;
        targets.push({ kind: "note", id: note.id, label: `📝 ${note.name}.txt` });
    });

    vfsState.folders.forEach(other => {
        if (other.id === folder.id) return;
        if (folder.children.some(c => c.kind === "folder" && c.id === other.id)) return;
        if (isFolderInsideFolder(folder.id, other.id)) return; // would create a loop
        targets.push({ kind: "folder", id: other.id, label: `📂 ${other.name}` });
    });

    // Games (level 2) can be put in folders too. Level 1 apps never can.
    SYSTEM_APPS_LIST.forEach(app => {
        if (!canBeInFolder("app", app.id)) return;
        if (folder.children.some(c => c.kind === "app" && c.id === app.id)) return;
        targets.push({ kind: "app", id: app.id, label: `🎮 ${app.label}` });
    });

    return targets;
}

function getFolderChildItems(folder) {
    const items = [];

    folder.children.forEach(child => {
        if (child.kind === "note") {
            const note = getEntity("note", child.id);
            if (!note) return;
            items.push({
                kind: "note",
                id: note.id,
                icon: "📝",
                name: `${note.name}.txt`,
                detail: `${(note.content || "").length} chars`
            });
        } else if (child.kind === "app") {
            const info = APP_REGISTRY[child.id];
            if (!info) return;
            items.push({
                kind: "system-app",
                id: child.id,
                icon: info.icon,
                name: info.label,
                detail: "Game"
            });
        } else {
            const sub = getEntity("folder", child.id);
            if (!sub) return;
            items.push({
                kind: "folder",
                id: sub.id,
                icon: "📂",
                name: sub.name,
                detail: pluralItems(sub.children.length)
            });
        }
    });

    return items;
}

function renderFolderViewer() {
    const folder = getEntity("folder", activeFolderId);
    const titleEl = document.getElementById("folderViewerTitle");
    const bodyEl = document.getElementById("folderViewerBody");
    if (!folder || !bodyEl) return;

    if (titleEl) titleEl.textContent = folder.name;

    const parent = findParentFolder("folder", folder.id);
    const chain = getFolderChain(folder);
    const items = getFolderChildItems(folder);
    const targets = getAddableTargets(folder);

    const pathHtml = [
        `<span class="ex-crumb is-static">This PC</span>`,
        `<span class="ex-crumb is-static">Desktop</span>`,
        ...chain.map((f, idx) => {
            const isLast = idx === chain.length - 1;
            return `<span class="ex-crumb ${isLast ? "is-static" : ""}" ${isLast ? "" : `data-open-folder="${f.id}"`}>${escapeHtml(f.name)}</span>`;
        })
    ].join(`<span class="ex-crumb-sep">›</span>`);

    const optionsHtml = targets
        .map(t => `<option value="${t.kind}::${t.id}">${escapeHtml(t.label)}</option>`)
        .join("");

    const tilesHtml = items.length
        ? items.map(item => buildExplorerTileHtml(item, selectedFolderKeys.has(`${item.kind}:${item.id}`))).join("")
        : `<div class="ex-empty" dir="rtl">این فولدر خالی است — فولدر یا نوت اضافه کنید، یا آیکونی را روی فولدر بکشید.</div>`;

    bodyEl.innerHTML = `
        <div class="ex-toolbar">
            <button type="button" class="ex-btn" id="folderUpBtn" ${parent ? "" : "disabled"}>← Back</button>
            <span class="ex-sep"></span>
            <button type="button" class="ex-btn" id="folderNewFolderBtn">＋ New folder</button>
            <button type="button" class="ex-btn" id="folderNewNoteBtn">＋ New note</button>
            <span class="ex-sep"></span>
            <button type="button" class="ex-btn" id="folderMoveOutBtn">↗ Move to Desktop</button>
            <button type="button" class="ex-btn ex-btn-danger" id="folderDeleteBtn">🗑 Delete</button>
        </div>

        <div class="ex-address">
            <div class="ex-path">${pathHtml}</div>
            <div class="ex-add-existing">
                <select id="folderAddTargetSelect" ${targets.length ? "" : "disabled"}>
                    <option value="">${targets.length ? "Add existing item…" : "Nothing to add"}</option>
                    ${optionsHtml}
                </select>
                <button type="button" class="ex-btn" id="folderAddItemBtn" ${targets.length ? "" : "disabled"}>＋ Add</button>
            </div>
        </div>

        <div class="ex-main ex-main-folder" id="folderIconGridBox" data-folder-background="true">
            <div class="ex-grid">${tilesHtml}</div>
        </div>

        <div class="ex-status" id="folderStatusBar"></div>
    `;

    const gridBox = document.getElementById("folderIconGridBox");

    const refreshStatus = () => {
        const statusEl = document.getElementById("folderStatusBar");
        if (!statusEl) return;

        const selected = selectedFolderKeys.size;
        statusEl.textContent = selected
            ? `${pluralItems(items.length)}   |   ${selected} selected`
            : pluralItems(items.length);

        const moveBtn = document.getElementById("folderMoveOutBtn");
        const delBtn = document.getElementById("folderDeleteBtn");
        if (moveBtn) moveBtn.disabled = selected === 0;
        if (delBtn) delBtn.disabled = selected === 0;
    };

    bindExplorerSelection(gridBox, selectedFolderKeys, () => {
        syncExplorerSelectionVisuals(gridBox, selectedFolderKeys);
        refreshStatus();
    });
    refreshStatus();

    document.getElementById("folderUpBtn")?.addEventListener("click", () => {
        if (parent) openFolderViewer(parent.id);
    });

    bodyEl.querySelectorAll("[data-open-folder]").forEach(crumb => {
        crumb.addEventListener("click", () => openFolderViewer(crumb.dataset.openFolder));
    });

    document.getElementById("folderNewFolderBtn")?.addEventListener("click", () => createNewFolderInteractive(folder.id));
    document.getElementById("folderNewNoteBtn")?.addEventListener("click", () => createNewNoteInteractive(folder.id));

    document.getElementById("folderAddItemBtn")?.addEventListener("click", () => {
        const select = document.getElementById("folderAddTargetSelect");
        if (!select || !select.value) return;

        const [kind, id] = select.value.split("::");
        if (moveEntityIntoFolder(kind, id, folder.id)) {
            saveVfsState();
            renderPinnedDesktopIcons();
        }
    });

    document.getElementById("folderMoveOutBtn")?.addEventListener("click", () => {
        const picked = getSelectedMovableEntities(selectedFolderKeys);
        if (picked.length === 0) return;

        picked.forEach(({ kind, id }) => moveEntityToDesktop(kind, id));
        selectedFolderKeys.clear();
        saveVfsState();
        renderPinnedDesktopIcons();
    });

    document.getElementById("folderDeleteBtn")?.addEventListener("click", () => {
        const picked = getSelectedUserEntities(selectedFolderKeys);
        selectedFolderKeys.clear();
        picked.forEach(({ kind, id }) => moveUserEntityToTrash(kind, id));
    });
}

/* =========================================================
   TRASH & RESTORE ANIMATION (PARTICLES)
   Delete : the icon crumbles into tiny particles (the real colors of its
            emoji) that fly into the Recycle Bin.
   Restore: the same particles leave the Recycle Bin and rebuild the shape
            of the file where it comes back.
========================================================= */

const PARTICLE_FX = {
    maxParticles: 260,
    glyphSize: 64,
    glyphFontSize: 48,

    trash: { minDuration: 650, maxDuration: 1050, maxDelay: 260 },
    restore: { minDuration: 750, maxDuration: 1150, maxDelay: 240 }
};

function getEmojiForKind(kind) {
    return kind === "folder" ? "📂" : "📝";
}

/* Where the item icon is on screen right now (desktop icon, explorer tile or folder tile) */
function findEntityIconRect(kind, id) {
    const selectors = [
        `.desktop-icon[data-entity-id="${id}"] .app-icon-box`,
        `[data-ek="${kind}:${id}"] .ex-item-icon`,
        `[data-ek="${kind}:${id}"]`
    ];

    for (const selector of selectors) {
        const el = Array.from(document.querySelectorAll(selector)).find(node => node.getClientRects().length > 0);
        if (el) return el.getBoundingClientRect();
    }
    return null;
}

/* The point the particles fly to / from: the Recycle Bin icon, or its taskbar button */
function findRecycleBinPoint() {
    const candidates = [
        '.desktop-icon[data-app="recycle-bin"] .app-icon-box',
        '.taskbar-app[data-app="recycle-bin"]'
    ];

    for (const selector of candidates) {
        const el = document.querySelector(selector);
        if (el && el.getClientRects().length > 0) {
            const r = el.getBoundingClientRect();
            return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        }
    }
    return { x: window.innerWidth - 60, y: window.innerHeight - 40 };
}

/* Draws the emoji on a hidden canvas and returns its visible pixels (position + color) */
function readEmojiPixels(emoji) {
    const size = PARTICLE_FX.glyphSize;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.font = `${PARTICLE_FX.glyphFontSize}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(emoji, size / 2, size / 2 + 2);

    const data = ctx.getImageData(0, 0, size, size).data;
    const pixels = [];

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const i = (y * size + x) * 4;
            if (data[i + 3] > 100) {
                pixels.push({ x, y, color: `rgb(${data[i]}, ${data[i + 1]}, ${data[i + 2]})` });
            }
        }
    }
    return pixels;
}

/* A random selection of the emoji pixels, positioned on top of `rect` */
function sampleEmojiPixels(emoji, rect) {
    const half = PARTICLE_FX.glyphSize / 2;
    const scale = rect.width / PARTICLE_FX.glyphFontSize;
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    let pixels = readEmojiPixels(emoji);

    // No emoji font available -> use random golden dots inside the icon box
    if (pixels.length === 0) {
        pixels = Array.from({ length: 120 }, () => ({
            x: half + (Math.random() - 0.5) * 40,
            y: half + (Math.random() - 0.5) * 40,
            color: "#d4af37"
        }));
    }

    pixels.sort(() => Math.random() - 0.5);

    return pixels.slice(0, PARTICLE_FX.maxParticles).map(pixel => ({
        x: centerX + (pixel.x - half) * scale,
        y: centerY + (pixel.y - half) * scale,
        centerX,
        centerY,
        color: pixel.color
    }));
}

/* DELETE: particles start on the icon and end at the Recycle Bin */
function createTrashParticles(rect, emoji, binPoint) {
    const fx = PARTICLE_FX.trash;

    return sampleEmojiPixels(emoji, rect).map(point => {
        // The particle first drifts outwards a little (the "crumbling" look)
        const angle = Math.atan2(point.y - point.centerY, point.x - point.centerX) + (Math.random() - 0.5) * 1.2;
        const burst = 14 + Math.random() * 34;

        return {
            startX: point.x,
            startY: point.y,
            controlX: point.x + Math.cos(angle) * burst,
            controlY: point.y + Math.sin(angle) * burst - 10 - Math.random() * 24,
            endX: binPoint.x + (Math.random() - 0.5) * 14,
            endY: binPoint.y + (Math.random() - 0.5) * 10,
            delay: Math.random() * fx.maxDelay,
            duration: fx.minDuration + Math.random() * (fx.maxDuration - fx.minDuration),
            size: 1.1 + Math.random() * 1.7,
            color: point.color
        };
    });
}

/* RESTORE: particles start at the Recycle Bin and end on the exact pixels of the icon */
function createRestoreParticles(binPoint, rect, emoji) {
    const fx = PARTICLE_FX.restore;

    return sampleEmojiPixels(emoji, rect).map(point => {
        const startX = binPoint.x + (Math.random() - 0.5) * 18;
        const startY = binPoint.y + (Math.random() - 0.5) * 12;

        // The path bends sideways and upwards, so the particles sweep out like a cloud
        const midX = (startX + point.x) / 2;
        const midY = (startY + point.y) / 2;

        return {
            startX,
            startY,
            controlX: midX + (Math.random() - 0.5) * 220,
            controlY: midY - 40 - Math.random() * 130,
            endX: point.x,
            endY: point.y,
            delay: Math.random() * fx.maxDelay,
            duration: fx.minDuration + Math.random() * (fx.maxDuration - fx.minDuration),
            size: 1.4 + Math.random() * 1.2,
            color: point.color
        };
    });
}

/* Quadratic curve: start -> control -> end */
function pointOnCurve(from, control, to, t) {
    const inv = 1 - t;
    return inv * inv * from + 2 * inv * t * control + t * t * to;
}

/* Starts slowly, then speeds up, then settles */
function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function bounceRecycleBin() {
    const targets = document.querySelectorAll(
        '.desktop-icon[data-app="recycle-bin"] .app-icon-box, .taskbar-app[data-app="recycle-bin"]'
    );

    targets.forEach(el => {
        el.classList.remove("bin-receive");
        void el.offsetWidth; // restart the CSS animation
        el.classList.add("bin-receive");
        setTimeout(() => el.classList.remove("bin-receive"), 520);
    });
}

/*
   Draws the particles on a full-screen canvas until all of them arrived.
   options.fadeOut     : particles shrink and fade at the end (delete)
   options.keepArrived : arrived particles stay drawn on their spot (restore)
   options.onQuarter() : called once, when 25% of the particles arrived
   options.onDone()    : called when everything is finished
*/
function runParticleCanvas(particles, options) {
    const canvas = document.createElement("canvas");
    const ratio = window.devicePixelRatio || 1;
    canvas.width = window.innerWidth * ratio;
    canvas.height = window.innerHeight * ratio;
    canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:20000;";
    document.body.appendChild(canvas);

    const ctx = canvas.getContext("2d");
    ctx.scale(ratio, ratio);

    const startTime = performance.now();
    let quarterReported = false;

    function frame(now) {
        const elapsed = now - startTime;
        let notArrived = 0;
        let arrived = 0;

        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

        particles.forEach(p => {
            const progress = (elapsed - p.delay) / p.duration;

            // Waiting: the particle still sits on its starting spot
            if (progress < 0) {
                notArrived++;
                ctx.fillStyle = p.color;
                ctx.fillRect(p.startX, p.startY, p.size, p.size);
                return;
            }

            // Arrived
            if (progress >= 1) {
                arrived++;
                if (options.keepArrived) {
                    ctx.fillStyle = p.color;
                    ctx.fillRect(p.endX, p.endY, p.size, p.size);
                }
                return;
            }

            // Flying
            notArrived++;
            const t = easeInOutCubic(progress);
            const x = pointOnCurve(p.startX, p.controlX, p.endX, t);
            const y = pointOnCurve(p.startY, p.controlY, p.endY, t);

            const fade = options.fadeOut && progress > 0.8 ? (1 - progress) / 0.2 : 1;
            const size = options.fadeOut ? p.size * (1 - 0.6 * progress) : p.size;

            ctx.globalAlpha = fade;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(x, y, size, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
        });

        if (!quarterReported && arrived > particles.length * 0.25) {
            quarterReported = true;
            options.onQuarter?.();
        }

        if (notArrived > 0) {
            requestAnimationFrame(frame);
            return;
        }

        canvas.remove();
        options.onDone?.();
    }

    requestAnimationFrame(frame);
}

function playTrashAnimation(kind, id) {
    // If the icon cannot be found on screen, the particles start from the screen center
    const rect = findEntityIconRect(kind, id) || {
        left: window.innerWidth / 2 - 24,
        top: window.innerHeight / 2 - 24,
        width: 48,
        height: 48
    };

    const particles = createTrashParticles(rect, getEmojiForKind(kind), findRecycleBinPoint());

    runParticleCanvas(particles, {
        fadeOut: true,
        keepArrived: false,
        onQuarter: bounceRecycleBin
    });
}

function playRestoreAnimation(kind, id) {
    const icon = document.querySelector(`.desktop-icon[data-entity-id="${id}"]`);
    const rect = findEntityIconRect(kind, id);
    if (!icon || !rect) return;

    // The real icon stays invisible until the particles finished building it
    icon.classList.add("is-materializing");

    const reveal = () => {
        icon.classList.remove("is-materializing");
        icon.classList.remove("pulse-anim-restore");
        void icon.offsetWidth; // restart the pop animation
        icon.classList.add("pulse-anim-restore");
    };

    // Safety net: the icon must never stay hidden
    const safetyTimer = setTimeout(reveal, 3500);

    bounceRecycleBin();

    runParticleCanvas(createRestoreParticles(findRecycleBinPoint(), rect, getEmojiForKind(kind)), {
        fadeOut: false,
        keepArrived: true,
        onDone: () => {
            clearTimeout(safetyTimer);
            reveal();
        }
    });
}

/* =========================================================
   RENAME / PIN / DELETE
========================================================= */

async function renameUserEntity(kind, id) {
    const item = getEntity(kind, id);
    if (!item) return;

    const valid = await openNameModal({
        title: kind === "folder" ? "تغییر نام فولدر" : "تغییر نام نوت",
        description: "نام جدید را وارد کنید (حداکثر ۲۸ کاراکتر).",
        initialValue: item.name,
        confirmLabel: "ذخیره نام"
    });
    if (!valid) return;

    item.name = valid;
    saveVfsState();

    if (kind === "note" && activeNoteId === id) {
        const titleEl = document.getElementById("noteEditorWindowTitle");
        const nameInput = document.getElementById("noteNameInput");
        if (titleEl) titleEl.textContent = `${valid}.txt`;
        if (nameInput) nameInput.value = valid;
    }

    renderPinnedDesktopIcons(item.id);
}

/* Show / hide an item on the desktop (only for items that are not inside a folder) */
function togglePinUserEntity(kind, id) {
    const item = getEntity(kind, id);
    if (!item) return;

    item.pinned = item.pinned === false;
    saveVfsState();
    renderPinnedDesktopIcons(item.pinned ? item.id : null);
}

function closeWindowById(appName) {
    const win = document.getElementById(`window-${appName}`);
    if (!win) return;

    if (typeof closeWindow === "function") closeWindow(win);
    else win.classList.remove("open");
}

function moveUserEntityToTrash(kind, id) {
    // Apps and games can never be deleted
    if (!canBeDeleted(kind, id)) return;

    const entity = getEntity(kind, id);
    if (!entity) return;

    // Must run before the DOM is re-rendered, while the icon is still on screen.
    // A problem in the animation must never stop the deletion itself.
    try {
        playTrashAnimation(kind, id);
    } catch (err) {
        console.warn("Trash animation failed:", err);
    }

    // The item leaves its parent folder; a deleted folder takes everything inside it along
    detachFromParentFolder(kind, id);

    const trashEntry = {
        id: generateId("trash"),
        itemType: kind,
        data: entity,
        bundle: { folders: [], notes: [] },
        deletedAt: getTimeLabel()
    };

    const removedFolderIds = new Set();
    const removedNoteIds = new Set();

    if (kind === "folder") {
        trashEntry.bundle = collectFolderContents(id);
        removedFolderIds.add(id);
        trashEntry.bundle.folders.forEach(f => removedFolderIds.add(f.id));
        trashEntry.bundle.notes.forEach(n => removedNoteIds.add(n.id));
    } else {
        removedNoteIds.add(id);
    }

    vfsState.folders = vfsState.folders.filter(f => !removedFolderIds.has(f.id));
    vfsState.notes = vfsState.notes.filter(n => !removedNoteIds.has(n.id));
    vfsState.trash.unshift(trashEntry);

    if (activeFolderId && removedFolderIds.has(activeFolderId)) {
        activeFolderId = null;
        closeWindowById("folder-viewer");
    }
    if (activeNoteId && removedNoteIds.has(activeNoteId)) {
        activeNoteId = null;
        closeWindowById("note-editor");
    }

    selectedDesktopKeys.delete(id);
    selectedExplorerKeys.delete(`${kind}:${id}`);
    selectedFolderKeys.delete(`${kind}:${id}`);

    saveVfsState();
    renderPinnedDesktopIcons();
    renderRecycleBin("انتقال به Recycle Bin انجام شد.");
}

/* =========================================================
   RECYCLE BIN (MULTI-SELECT HIGHLIGHT, RESTORE & PURGE)
========================================================= */

function restoreTrashEntries(trashIds) {
    if (!trashIds || trashIds.length === 0) return;

    const remaining = [];
    const restoredRefs = [];
    let restoredCount = 0;
    let lastRestoredId = null;

    vfsState.trash.forEach(entry => {
        if (!trashIds.includes(entry.id)) {
            remaining.push(entry);
            return;
        }

        // Restored items always come back on the desktop
        entry.data.pinned = true;
        if (entry.itemType === "folder") {
            vfsState.folders.push(entry.data);
            if (entry.bundle) {
                vfsState.folders.push(...entry.bundle.folders);
                vfsState.notes.push(...entry.bundle.notes);
            }
        } else if (entry.itemType === "note") {
            vfsState.notes.push(entry.data);
        }

        restoredRefs.push({ kind: entry.itemType, id: entry.data.id });
        lastRestoredId = entry.data.id;
        selectedTrashIds.delete(entry.id);
        restoredCount++;
    });

    vfsState.trash = remaining;
    saveVfsState();
    renderPinnedDesktopIcons(lastRestoredId);
    renderRecycleBin(`بازگردانی ${restoredCount} آیتم انجام شد.`);

    // The icons are on the desktop now: let the particles rebuild them
    restoredRefs.forEach(({ kind, id }) => {
        try {
            playRestoreAnimation(kind, id);
        } catch (err) {
            console.warn("Restore animation failed:", err);
        }
    });
}

function renderRecycleBin(statusMsg = "") {
    const grid = document.getElementById("recycleBinItemsGrid");
    const banner = document.getElementById("recycleBinStatusBanner");

    if (banner && statusMsg) {
        banner.textContent = statusMsg;
        banner.style.color = "#34d399";
    } else if (banner && !statusMsg) {
        banner.textContent = `ITEMS IN TRASH: ${vfsState.trash.length} • SELECTED: ${selectedTrashIds.size}`;
        banner.style.color = "var(--text-muted)";
    }

    if (!grid) return;
    grid.innerHTML = "";

    if (vfsState.trash.length === 0) {
        grid.innerHTML = `<div dir="rtl" style="grid-column:1/-1;padding:20px;text-align:center;color:var(--text-muted);font-size:12px;">سطل زباله خالی است.</div>`;
        renderThisPcExplorer();
        return;
    }

    vfsState.trash.forEach(entry => {
        const card = document.createElement("div");
        const isSelected = selectedTrashIds.has(entry.id);
        card.className = `pulse-selectable pulse-anim-enter ${isSelected ? "is-selected" : ""}`;
        card.dataset.trashId = entry.id;
        card.style.cssText = `
            padding: 12px;
            border-radius: 12px;
            border: 1px solid var(--border);
            background: rgba(255,255,255,0.03);
            display: flex;
            flex-direction: column;
            gap: 6px;
            cursor: pointer;
            user-select: none;
            transition: border-color 150ms ease, background 150ms ease;
        `;

        const isFolder = entry.itemType === "folder";
        const innerCount = entry.bundle ? entry.bundle.folders.length + entry.bundle.notes.length : 0;
        const icon = isFolder ? "📂" : "📝";
        const ext = isFolder ? `FOLDER${innerCount ? ` • +${innerCount}` : ""}` : "NOTE (.TXT)";

        card.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;font-family:var(--font-code);font-size:9px;color:var(--text-muted);">
                <span>${ext}</span>
                <span>${escapeHtml(entry.deletedAt || "")}</span>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
                <span style="font-size:18px;">${icon}</span>
                <strong style="font-family:var(--font-code);font-size:11px;color:var(--text);word-break:break-word;">${escapeHtml(entry.data.name)}</strong>
            </div>
        `;

        card.addEventListener("click", e => {
            if (e.ctrlKey || e.metaKey || e.shiftKey) {
                if (selectedTrashIds.has(entry.id)) selectedTrashIds.delete(entry.id);
                else selectedTrashIds.add(entry.id);
            } else {
                const wasOnlyThis = selectedTrashIds.size === 1 && selectedTrashIds.has(entry.id);
                selectedTrashIds.clear();
                if (!wasOnlyThis) selectedTrashIds.add(entry.id);
            }
            renderRecycleBin();
        });

        grid.appendChild(card);
    });

    renderThisPcExplorer();
}

document.getElementById("recycleRestoreSelectedBtn")?.addEventListener("click", () => {
    if (selectedTrashIds.size === 0) return;
    restoreTrashEntries(Array.from(selectedTrashIds));
});

document.getElementById("recycleRestoreAllBtn")?.addEventListener("click", () => {
    if (vfsState.trash.length === 0) return;
    restoreTrashEntries(vfsState.trash.map(t => t.id));
});

document.getElementById("recycleEmptyAllBtn")?.addEventListener("click", () => {
    if (vfsState.trash.length === 0) return;
    vfsState.trash = [];
    selectedTrashIds.clear();
    saveVfsState();
    renderRecycleBin("سطل زباله خالی شد.");
});

/* First draw (scripts run at the end of <body>, so the DOM is ready) */
renderPinnedDesktopIcons();
renderRecycleBin();

/* =========================================================
   WINDOW ARRANGING (SHARED BY CONTEXT MENU & CONTROL CENTER)
========================================================= */

function arrangeOpenWindows() {
    if (isMobileViewport()) return;

    const openWins = Array.from(document.querySelectorAll(".app-window.open"));

    openWins.forEach((win, idx) => {
        win.classList.remove("maximized");

        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const left = Math.min(80 + col * 360, Math.max(20, window.innerWidth - win.offsetWidth - 20));
        const top = Math.min(72 + row * 280, Math.max(20, window.innerHeight - win.offsetHeight - 84));

        win.style.left = `${left}px`;
        win.style.top = `${top}px`;
        win.style.transform = "none";

        if (typeof bringToFront === "function") bringToFront(win);
    });
}

/* =========================================================
   WINDOWS-STYLE CONTEXT MENU (DESKTOP ONLY, HOVER SUBMENU)
========================================================= */

let pulseContextMenu = null;
let contextTargetMeta = null;

function createPulseContextMenu() {
    if (pulseContextMenu) return pulseContextMenu;

    const menu = document.createElement("div");
    menu.id = "pulseContextMenu";
    menu.setAttribute("role", "menu");
    menu.style.cssText = `
        position: fixed;
        z-index: 20000;
        min-width: 215px;
        padding: 6px;
        border-radius: 12px;
        border: 1px solid var(--border-gold, rgba(212, 175, 55, 0.35));
        background: var(--popup-bg, rgba(10, 15, 24, 0.97));
        backdrop-filter: blur(14px);
        box-shadow: 0 18px 44px rgba(0, 0, 0, 0.65);
        font-family: var(--font-code, monospace);
        font-size: 11px;
        color: var(--text, #f8fafc);
        display: none;
        flex-direction: column;
        gap: 3px;
    `;
    document.body.appendChild(menu);
    pulseContextMenu = menu;
    return menu;
}

function addMenuDivider(menu) {
    const hr = document.createElement("div");
    hr.style.cssText = "height: 1px; background: var(--border, rgba(255,255,255,0.08)); margin: 3px 4px;";
    menu.appendChild(hr);
}

function addMenuButton(menu, label, onClick, extraStyle = "") {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pulse-ctx-item";
    btn.textContent = label;
    if (extraStyle) btn.style.cssText += extraStyle;
    btn.addEventListener("click", e => {
        e.stopPropagation();
        hidePulseContextMenu();
        onClick();
    });
    menu.appendChild(btn);
    return btn;
}

/* "Pin to taskbar" / "Unpin from taskbar" (shown for every pinnable app) */
function addTaskbarPinMenuItem(menu, appId) {
    if (!isAppPinnable(appId)) return;

    if (isAppPinned(appId)) {
        addMenuButton(menu, "📌 Unpin from taskbar", () => unpinAppFromTaskbar(appId));
    } else {
        addMenuButton(menu, "📌 Pin to taskbar", () => pinAppToTaskbar(appId));
    }
}

/*
   Which selection a right-clicked item belongs to
   (desktop icons, This PC window or the folder window).
*/
function getSelectionStoreForMeta(meta) {
    const id = meta.kind === "system-app" ? meta.app : meta.id;

    if (meta.source === "desktop") {
        return { set: selectedDesktopKeys, key: id, refresh: syncDesktopSelectionVisuals };
    }
    if (meta.source === "this-pc") {
        return { set: selectedExplorerKeys, key: `${meta.kind}:${id}`, refresh: renderThisPcExplorer };
    }
    if (meta.source === "folder") {
        return { set: selectedFolderKeys, key: `${meta.kind}:${id}`, refresh: renderFolderViewer };
    }
    return null;
}

/*
   Everything that "Delete" should remove.
   If the clicked item is part of a bigger selection, the whole selection goes
   to the Recycle Bin. Otherwise only the clicked item.
*/
function getDeleteTargets(meta) {
    const clicked = { kind: meta.kind, id: meta.id };
    const store = getSelectionStoreForMeta(meta);
    if (!store) return [clicked];

    let selected = [];

    if (meta.source === "desktop") {
        selected = Array.from(store.set).map(key => {
            if (getEntity("folder", key)) return { kind: "folder", id: key };
            if (getEntity("note", key)) return { kind: "note", id: key };
            return null;
        }).filter(Boolean);
    } else {
        selected = getSelectedUserEntities(store.set);
    }

    const clickedIsSelected = selected.some(item => item.kind === clicked.kind && item.id === clicked.id);
    return clickedIsSelected ? selected : [clicked];
}

/* Touch screens: "Select" starts selection mode (taps then select more items) */
function addSelectMenuItem(menu, meta) {
    if (!isMobileViewport()) return;

    const store = getSelectionStoreForMeta(meta);
    if (!store) return;

    const isSelected = store.set.has(store.key);

    addMenuButton(menu, isSelected ? "☐ Unselect" : "☑ Select", () => {
        const current = getSelectionStoreForMeta(meta);
        if (!current) return;

        if (current.set.has(current.key)) current.set.delete(current.key);
        else current.set.add(current.key);
        current.refresh();
    });
}

/* ---------- Menu for desktop / This PC / Start icons of system apps ---------- */
function buildSystemAppMenu(menu, meta) {
    const appId = meta.app;

    addMenuButton(menu, "🚀 Open", () => openWindow(appId), "color: var(--cyan, #22d3ee); font-weight: 600;");

    // A game that lives inside a folder can be taken out again
    if (findParentFolder("app", appId)) {
        addMenuButton(menu, "🖥 Move to Desktop", () => {
            moveEntityToDesktop("app", appId);
            saveVfsState();
            renderPinnedDesktopIcons();
        });
    }

    addSelectMenuItem(menu, meta);

    if (appId === "about") {
        addMenuButton(menu, "⚙ Properties (System & Lab)", () => openWindow("pc-properties"), "color: var(--gold, #d4af37); font-weight: 700;");
    }

    if (appId === "recycle-bin") {
        addMenuDivider(menu);
        addMenuButton(menu, "♻ Restore Selected", () => {
            if (selectedTrashIds.size > 0) restoreTrashEntries(Array.from(selectedTrashIds));
        });
        addMenuButton(menu, "↺ Restore All", () => {
            if (vfsState.trash.length > 0) restoreTrashEntries(vfsState.trash.map(t => t.id));
        });
        addMenuButton(menu, "🔥 Empty All", () => {
            document.getElementById("recycleEmptyAllBtn")?.click();
        }, "color: #fb7185;");
    }

    addMenuDivider(menu);
    addTaskbarPinMenuItem(menu, appId);

    // Only desktop icons can be re-arranged
    if (meta.source === "desktop" && !isMobileViewport()) {
        addMenuDivider(menu);
        addMenuButton(menu, "🧩 Reset Icon Positions", resetDesktopIconPositionsToDefault);
    }
}

/* ---------- Menu for taskbar buttons ---------- */
function buildTaskbarAppMenu(menu, meta) {
    const appId = meta.app;
    const windowEl = document.getElementById(`window-${appId}`);
    const isOpen = Boolean(windowEl && windowEl.classList.contains("open"));
    const isRunning = runningApps.has(appId);

    addMenuButton(menu, isOpen ? `⬆ Bring ${getAppLabel(appId)} to front` : `🚀 Open ${getAppLabel(appId)}`, () => {
        openWindow(appId);
    }, "color: var(--cyan, #22d3ee); font-weight: 600;");

    addMenuDivider(menu);
    addTaskbarPinMenuItem(menu, appId);

    if (isRunning && windowEl) {
        addMenuButton(menu, "✖ Close window", () => closeWindow(windowEl), "color: #fb7185;");
    }
}

/* ---------- Menu for user folders & notes ---------- */
function buildUserEntityMenu(menu, meta) {
    const entity = getEntity(meta.kind, meta.id);
    const parentFolder = findParentFolder(meta.kind, meta.id);
    const isPinned = entity?.pinned !== false;

    addMenuButton(menu, meta.kind === "folder" ? "📂 Open Folder" : "📝 Open Note Sheet", () => {
        if (meta.kind === "folder") openFolderViewer(meta.id);
        else openNoteEditor(meta.id);
    });
    addMenuButton(menu, "✏ Rename", () => renameUserEntity(meta.kind, meta.id));

    if (parentFolder) {
        // Items inside a folder can be moved back to the desktop
        addMenuButton(menu, "🖥 Move to Desktop", () => {
            moveEntityToDesktop(meta.kind, meta.id);
            saveVfsState();
            renderPinnedDesktopIcons(meta.id);
        });
    } else {
        addMenuButton(menu, isPinned ? "📌 Unpin from Desktop" : "📌 Pin to Desktop", () =>
            togglePinUserEntity(meta.kind, meta.id)
        );
    }

    addSelectMenuItem(menu, meta);

    // Deleting a selected item deletes the whole selection
    const deleteTargets = getDeleteTargets(meta);
    const deleteLabel = deleteTargets.length > 1
        ? `🗑️ Delete ${deleteTargets.length} items to Recycle Bin`
        : "🗑️ Delete to Recycle Bin";

    addMenuDivider(menu);
    addMenuButton(
        menu,
        deleteLabel,
        () => deleteTargets.forEach(({ kind, id }) => moveUserEntityToTrash(kind, id)),
        "color: #fb7185;"
    );
}

/* ---------- Menu for the empty area inside an opened folder ---------- */
function buildFolderBackgroundMenu(menu) {
    addMenuButton(menu, "📁 New folder", () => createNewFolderInteractive(activeFolderId));
    addMenuButton(menu, "📝 New note", () => createNewNoteInteractive(activeFolderId));
}

/* ---------- Menu for the empty desktop ---------- */
function buildDesktopMenu(menu) {
    // Touch screens have no hover, so the "New" items are plain buttons there
    if (isMobileViewport()) {
        addMenuButton(menu, "📁 New folder", () => createNewFolderInteractive());
        addMenuButton(menu, "📝 New note", () => createNewNoteInteractive());
        return;
    }

    addMenuButton(menu, "🔄 Refresh", () => location.reload());
    addMenuButton(menu, "📐 Sort Open Windows", arrangeOpenWindows);

    const newBtn = document.createElement("div");
    newBtn.className = "pulse-ctx-item has-submenu";
    newBtn.innerHTML = `
        <span>➕ New</span>
        <span style="opacity:0.7;">▶</span>
        <div class="pulse-ctx-submenu">
            <div class="pulse-ctx-submenu-inner">
                <button type="button" class="pulse-ctx-item" id="ctxNewFolderBtn">📁 Folder</button>
                <button type="button" class="pulse-ctx-item" id="ctxNewNoteBtn">📝 Note</button>
            </div>
        </div>
    `;
    menu.appendChild(newBtn);

    let hoverCloseTimer = null;
    newBtn.addEventListener("mouseenter", () => {
        if (hoverCloseTimer) clearTimeout(hoverCloseTimer);
        newBtn.classList.add("is-open");
    });
    newBtn.addEventListener("mouseleave", () => {
        hoverCloseTimer = setTimeout(() => {
            newBtn.classList.remove("is-open");
        }, 120);
    });

    newBtn.querySelector("#ctxNewFolderBtn")?.addEventListener("click", e => {
        e.stopPropagation();
        hidePulseContextMenu();
        createNewFolderInteractive();
    });

    newBtn.querySelector("#ctxNewNoteBtn")?.addEventListener("click", e => {
        e.stopPropagation();
        hidePulseContextMenu();
        createNewNoteInteractive();
    });

    addMenuDivider(menu);
    addMenuButton(menu, "🧩 Reset Icon Positions", resetDesktopIconPositionsToDefault);
}

function buildContextMenuItems(menu, meta) {
    menu.innerHTML = "";

    switch (meta.kind) {
        case "system-app":
            buildSystemAppMenu(menu, meta);
            break;
        case "taskbar-app":
            buildTaskbarAppMenu(menu, meta);
            break;
        case "folder":
        case "note":
            buildUserEntityMenu(menu, meta);
            break;
        case "folder-background":
            buildFolderBackgroundMenu(menu);
            break;
        default:
            buildDesktopMenu(menu);
    }
}

function hidePulseContextMenu() {
    if (pulseContextMenu) {
        pulseContextMenu.style.display = "none";
    }
    contextTargetMeta = null;
}

/*
   Works out what was right-clicked.
   Returns null when no custom menu should be shown (e.g. inside the terminal).
*/
function resolveContextTarget(target) {
    // Taskbar buttons
    const taskbarBtn = target.closest(".taskbar-app");
    if (taskbarBtn) return { kind: "taskbar-app", app: taskbarBtn.dataset.app };

    // Items inside Start menu / This PC / Folder viewer
    const ctxItem = target.closest("[data-ctx-kind]");
    if (ctxItem) {
        const kind = ctxItem.dataset.ctxKind;
        const id = ctxItem.dataset.ctxId;

        let source = null;
        if (ctxItem.closest("#window-folder-viewer")) source = "folder";
        else if (ctxItem.closest("#window-about")) source = "this-pc";

        return kind === "system-app" ? { kind, app: id, id, source } : { kind, id, source };
    }

    // Desktop icons
    const iconBtn = target.closest(".desktop-icon");
    if (iconBtn) {
        const type = iconBtn.dataset.entityType;
        if (type === "folder" || type === "note") {
            return { kind: type, id: iconBtn.dataset.entityId, source: "desktop" };
        }
        if (iconBtn.dataset.app) {
            return { kind: "system-app", app: iconBtn.dataset.app, id: iconBtn.dataset.app, source: "desktop" };
        }
    }

    // Empty space inside an opened folder
    if (target.closest("#window-folder-viewer")) {
        return target.closest("#folderIconGridBox") ? { kind: "folder-background" } : null;
    }

    if (target.closest("#window-recycle-bin")) return { kind: "system-app", app: "recycle-bin" };
    if (target.closest("#window-about")) return { kind: "desktop" };

    // Other windows, taskbar, Start menu: no custom menu
    if (target.closest(".app-window, .taskbar, .start-menu")) return null;

    return { kind: "desktop" };
}

/* Time the menu was opened (a touch long-press must not close it again by itself) */
let contextMenuOpenedAt = 0;

/*
   Opens the menu for `target` at a screen position.
   Used by the mouse right-click and by the touch long-press.
*/
function showContextMenuAt(target, clientX, clientY) {
    contextTargetMeta = resolveContextTarget(target);
    if (!contextTargetMeta) {
        hidePulseContextMenu();
        return;
    }

    const menu = createPulseContextMenu();
    buildContextMenuItems(menu, contextTargetMeta);
    menu.style.display = "flex";
    contextMenuOpenedAt = performance.now();

    const rect = menu.getBoundingClientRect();
    const menuW = rect.width || 215;
    const menuH = rect.height || 180;

    let x = Math.min(clientX, window.innerWidth - menuW - 12);
    let y = Math.min(clientY, window.innerHeight - menuH - 12);

    // Taskbar menus open upwards, above the taskbar (like Windows)
    if (contextTargetMeta.kind === "taskbar-app") {
        const taskbarTop = document.querySelector(".taskbar")?.getBoundingClientRect().top ?? window.innerHeight - 56;
        y = taskbarTop - menuH - 8;
    }

    menu.style.left = `${Math.max(8, x)}px`;
    menu.style.top = `${Math.max(8, y)}px`;
}

document.addEventListener("contextmenu", e => {
    // On touch screens the menu comes from the long-press below, not from this event
    if (isMobileViewport()) {
        e.preventDefault();
        return;
    }

    if (suppressNextContextMenu) {
        e.preventDefault();
        suppressNextContextMenu = false;
        return;
    }

    const target = e.target;
    if (!target || !target.closest) return;

    // Let the browser handle text fields (copy / paste)
    if (target.closest("input, textarea, [contenteditable='true']")) {
        return;
    }

    e.preventDefault();

    // Right-clicking a desktop icon that is not selected selects it first
    const iconBtn = target.closest(".desktop-icon");
    if (iconBtn) {
        const key = getIconKey(iconBtn);
        if (key && !selectedDesktopKeys.has(key)) {
            selectedDesktopKeys.clear();
            selectedDesktopKeys.add(key);
            syncDesktopSelectionVisuals();
        }
    }

    // Same for tiles inside This PC / the folder window
    const tile = target.closest("[data-ek]");
    if (tile) {
        const selection = tile.closest("#window-folder-viewer")
            ? selectedFolderKeys
            : tile.closest("#window-about") ? selectedExplorerKeys : null;

        if (selection && !selection.has(tile.dataset.ek)) {
            selection.clear();
            selection.add(tile.dataset.ek);
            syncExplorerSelectionVisuals(tile.closest(".ex-main"), selection);
        }
    }

    showContextMenuAt(target, e.clientX, e.clientY);
});

document.addEventListener("click", e => {
    if (!pulseContextMenu || pulseContextMenu.contains(e.target)) return;

    // Ignore the click that can follow the finger being lifted after a long-press
    if (performance.now() - contextMenuOpenedAt < 350) return;

    hidePulseContextMenu();
});

/* =========================================================
   TOUCH LONG-PRESS = RIGHT-CLICK
   Hold a finger on an icon, folder, note, taskbar button or the
   empty desktop to get the same menu as a right-click.
========================================================= */

const LONG_PRESS_MS = 500;
const LONG_PRESS_MOVE_LIMIT = 10;

let longPressTimer = null;
let longPressStart = null;
let suppressTouchClickUntil = 0;

function cancelLongPress() {
    if (longPressTimer) clearTimeout(longPressTimer);
    longPressTimer = null;
    longPressStart = null;
}

document.addEventListener("touchstart", e => {
    cancelLongPress();

    if (!isMobileViewport() || e.touches.length !== 1) return;
    if (e.target.closest("input, textarea, select, #pulseContextMenu")) return;

    const touch = e.touches[0];
    const target = e.target;
    longPressStart = { x: touch.clientX, y: touch.clientY };

    longPressTimer = setTimeout(() => {
        longPressTimer = null;

        if (navigator.vibrate) navigator.vibrate(15);

        // The tap that ends this press must not open the icon
        suppressTouchClickUntil = performance.now() + 700;
        showContextMenuAt(target, longPressStart.x, longPressStart.y);
    }, LONG_PRESS_MS);
}, { passive: true });

document.addEventListener("touchmove", e => {
    if (!longPressStart) return;

    const touch = e.touches[0];
    const moved = Math.hypot(touch.clientX - longPressStart.x, touch.clientY - longPressStart.y);
    if (moved > LONG_PRESS_MOVE_LIMIT) cancelLongPress();
}, { passive: true });

document.addEventListener("touchend", cancelLongPress, { passive: true });
document.addEventListener("touchcancel", cancelLongPress, { passive: true });

/* Capture phase: swallow the click that follows a long-press (outside the menu) */
document.addEventListener("click", e => {
    if (performance.now() >= suppressTouchClickUntil) return;
    if (pulseContextMenu && pulseContextMenu.contains(e.target)) return;

    e.preventDefault();
    e.stopPropagation();
}, true);

window.addEventListener("resize", hidePulseContextMenu);

document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
        hidePulseContextMenu();
    }
});

/* =========================================================
   THIS PC PROPERTIES — INTERACTIVE SYSTEM LAB & MONITOR
========================================================= */

const pcTabBtns = document.querySelectorAll(".pc-tab-btn[data-pc-tab]");
const pcTabRunner = document.getElementById("pcTabRunner");
const pcTabMonitor = document.getElementById("pcTabMonitor");
const pcSnippetInput = document.getElementById("pcSnippetInput");
const pcSnippetOutput = document.getElementById("pcSnippetOutput");
const pcRunSnippetBtn = document.getElementById("pcRunSnippetBtn");
const pcPresetMathBtn = document.getElementById("pcPresetMathBtn");
const pcStorageSummary = document.getElementById("pcStorageSummary");
const pcWindowList = document.getElementById("pcWindowList");
const pcRefreshMonitorBtn = document.getElementById("pcRefreshMonitorBtn");

const appLabelsMap = {
    about: "This PC",
    "pc-properties": "PC Properties",
    projects: "Projects",
    terminal: "Terminal",
    contact: "Contact",
    settings: "Settings",
    "recycle-bin": "Recycle Bin",
    "folder-viewer": "Folder Explorer",
    "note-editor": "Note Sheet",
    "game-snake": "Snake",
    "game-tictactoe": "Tic-Tac-Toe",
    "game-guess": "Cyber Guess"
};

function runPcSnippet() {
    if (!pcSnippetInput || !pcSnippetOutput) return;
    const code = pcSnippetInput.value.trim();
    if (!code) return;

    const t0 = performance.now();
    try {
        const fn = new Function(`"use strict"; return (${code});`);
        const result = fn();
        const dt = (performance.now() - t0).toFixed(2);
        const formatted = typeof result === "object" ? JSON.stringify(result) : String(result);
        pcSnippetOutput.style.color = "#34d399";
        pcSnippetOutput.textContent = `${formatted}  (${dt} ms)`;
    } catch (err) {
        try {
            const stmtFn = new Function(`"use strict"; ${code}`);
            const result = stmtFn();
            const dt = (performance.now() - t0).toFixed(2);
            pcSnippetOutput.style.color = "#34d399";
            pcSnippetOutput.textContent = `${result === undefined ? "Executed successfully" : String(result)}  (${dt} ms)`;
        } catch (err2) {
            pcSnippetOutput.style.color = "#fb7185";
            pcSnippetOutput.textContent = `Error: ${err2.message}`;
        }
    }
}

function renderPcMonitor() {
    if (pcStorageSummary) {
        let totalBytes = 0;
        let pulseKeys = 0;
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && k.startsWith("pulse-")) {
                    pulseKeys++;
                    const v = localStorage.getItem(k) || "";
                    totalBytes += (k.length + v.length) * 2;
                }
            }
        } catch (err) {
            /* Ignore storage errors */
        }
        pcStorageSummary.textContent = `SAVED SETTINGS & VFS: ${pulseKeys} KEYS (${totalBytes} B)`;
    }

    if (pcWindowList) {
        pcWindowList.innerHTML = "";
        document.querySelectorAll(".app-window[data-window]").forEach(win => {
            const appName = win.dataset.window;
            const title = appLabelsMap[appName] || appName;
            const isOpen = win.classList.contains("open");
            const badge = document.createElement("button");
            badge.type = "button";
            badge.innerHTML = `
                <span style="display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;">
                    <span>${title}</span>
                    <small style="font-size:8px;opacity:0.85;">${isOpen ? "OPEN" : "IDLE"}</small>
                </span>
            `;
            badge.style.cssText = `
                padding: 7px 10px;
                border-radius: 8px;
                border: 1px solid ${isOpen ? "rgba(52,211,153,0.45)" : "var(--border)"};
                background: ${isOpen ? "rgba(52,211,153,0.12)" : "rgba(255,255,255,0.03)"};
                color: ${isOpen ? "#34d399" : "var(--text-soft)"};
                cursor: pointer;
                text-align: left;
            `;
            badge.addEventListener("click", () => {
                if (typeof openWindow === "function") {
                    openWindow(appName);
                    renderPcMonitor();
                }
            });
            pcWindowList.appendChild(badge);
        });
    }
}

pcTabBtns.forEach(btn => {
    btn.addEventListener("click", () => {
        const tab = btn.dataset.pcTab;
        pcTabBtns.forEach(b => {
            const active = b === btn;
            b.style.borderColor = active ? "var(--border-gold)" : "var(--border)";
            b.style.background = active ? "rgba(212,175,55,0.15)" : "rgba(255,255,255,0.04)";
            b.style.color = active ? "var(--gold)" : "var(--text-soft)";
        });

        if (pcTabRunner && pcTabMonitor) {
            pcTabRunner.style.display = tab === "runner" ? "flex" : "none";
            pcTabMonitor.style.display = tab === "monitor" ? "flex" : "none";
        }

        if (tab === "monitor") {
            renderPcMonitor();
        }
    });
});

document.querySelectorAll(".pc-preset-btn[data-code]").forEach(btn => {
    btn.addEventListener("click", () => {
        if (pcSnippetInput) {
            pcSnippetInput.value = btn.dataset.code;
            runPcSnippet();
        }
    });
});

if (pcPresetMathBtn && pcSnippetInput) {
    pcPresetMathBtn.addEventListener("click", () => {
        pcSnippetInput.value = "let s = 0; for (let i = 1; i <= 1000000; i++) s += i % 7; 'Checksum: ' + s;";
        runPcSnippet();
    });
}

if (pcRunSnippetBtn) {
    pcRunSnippetBtn.addEventListener("click", runPcSnippet);
}

if (pcRefreshMonitorBtn) {
    pcRefreshMonitorBtn.addEventListener("click", renderPcMonitor);
}

/* =========================================================
   SYSTEM CLOCK
========================================================= */

const systemClock = document.getElementById("systemClock");

function updateClock() {
    if (!systemClock) return;
    const now = new Date();
    systemClock.textContent = now.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
    });
}

updateClock();
setInterval(updateClock, 1000);

/* =========================================================
   THEME SWITCHER, WINDOW SORT & WIDGETS (CONTROL CENTER)
========================================================= */

const themeButtons = document.querySelectorAll(".theme-btn");
const allowedThemes = ["gold", "light", "oled", "matrix", "cyber", "crimson", "violet", "pure-dark", "win7"];

const toggleBgCanvasBtn = document.getElementById("toggleBgCanvasBtn");
const cascadeWindowsBtn = document.getElementById("cascadeWindowsBtn");
const reopenGuideBtn = document.getElementById("reopenGuideBtn");
const toggleFullscreenBtn = document.getElementById("toggleFullscreenBtn");
const resetSettingsBtn = document.getElementById("resetSettingsBtn");
const telemetryTheme = document.getElementById("telemetryTheme");
const telemetryViewport = document.getElementById("telemetryViewport");

let savedTheme = "gold";
let bgFxEnabled = true;

try {
    const stored = localStorage.getItem("pulse-theme");
    if (stored && allowedThemes.includes(stored)) {
        savedTheme = stored;
    }
    const storedBg = localStorage.getItem("pulse-bg-fx");
    if (storedBg === "false") bgFxEnabled = false;
} catch (err) {
    savedTheme = "gold";
}

function updateTelemetry(currentTheme) {
    if (telemetryTheme) {
        telemetryTheme.textContent = currentTheme.toUpperCase();
    }
    if (telemetryViewport) {
        telemetryViewport.textContent = `${window.innerWidth}×${window.innerHeight}`;
    }
}

function updateBgFxUI() {
    const canvas = document.getElementById("pulseCanvas");
    const isPureDark = document.body.classList.contains("theme-pure-dark");

    if (canvas) {
        canvas.style.display = (!bgFxEnabled || isPureDark) ? "none" : "block";
    }

    if (toggleBgCanvasBtn) {
        toggleBgCanvasBtn.textContent = bgFxEnabled ? "ON" : "OFF";
        toggleBgCanvasBtn.style.borderColor = bgFxEnabled ? "rgba(52,211,153,0.4)" : "var(--border)";
        toggleBgCanvasBtn.style.background = bgFxEnabled ? "rgba(52,211,153,0.14)" : "rgba(255,255,255,0.06)";
        toggleBgCanvasBtn.style.color = bgFxEnabled ? "#34d399" : "var(--text-muted)";
    }
}

function applyTheme(theme) {
    const safeTheme = allowedThemes.includes(theme) ? theme : "gold";

    allowedThemes.forEach(t => {
        if (t !== "gold") {
            document.body.classList.remove(`theme-${t}`);
        }
    });

    if (safeTheme !== "gold") {
        document.body.classList.add(`theme-${safeTheme}`);
    }

    try {
        localStorage.setItem("pulse-theme", safeTheme);
    } catch (err) {
        /* Ignore storage errors */
    }

    updateBgFxUI();
    updateTelemetry(safeTheme);
}

applyTheme(savedTheme);
window.addEventListener("resize", () => {
    const active = allowedThemes.find(t => t !== "gold" && document.body.classList.contains(`theme-${t}`)) || "gold";
    updateTelemetry(active);
    applyIconPositionsToDesktop();
});

themeButtons.forEach(button => {
    button.addEventListener("click", () => {
        const theme = button.dataset.theme;
        applyTheme(theme);
    });
});

if (toggleBgCanvasBtn) {
    toggleBgCanvasBtn.addEventListener("click", () => {
        bgFxEnabled = !bgFxEnabled;
        try {
            localStorage.setItem("pulse-bg-fx", String(bgFxEnabled));
        } catch (err) {
            /* Ignore storage errors */
        }
        updateBgFxUI();
    });
}

if (cascadeWindowsBtn) {
    cascadeWindowsBtn.addEventListener("click", arrangeOpenWindows);
}

if (reopenGuideBtn) {
    reopenGuideBtn.addEventListener("click", () => {
        if (window.PulseGuide && typeof window.PulseGuide.open === "function") {
            window.PulseGuide.open();
        }
    });
}

if (toggleFullscreenBtn) {
    toggleFullscreenBtn.addEventListener("click", () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    });
}

if (resetSettingsBtn) {
    resetSettingsBtn.addEventListener("click", () => {
        bgFxEnabled = true;
        try {
            localStorage.removeItem("pulse-theme");
            localStorage.removeItem("pulse-bg-fx");
        } catch (err) {
            /* Ignore storage errors */
        }
        resetDesktopIconPositionsToDefault();
        resetTaskbarPinsToDefault();
        applyTheme("gold");
    });
}

/* --- WIDGET 1: QUICK SCRATCHPAD --- */
const quickScratchpad = document.getElementById("quickScratchpad");
const clearScratchpadBtn = document.getElementById("clearScratchpadBtn");

if (quickScratchpad) {
    try {
        const savedNote = localStorage.getItem("pulse-quick-note");
        if (savedNote) quickScratchpad.value = savedNote;
    } catch (err) {
        /* Ignore storage errors */
    }

    quickScratchpad.addEventListener("input", () => {
        try {
            localStorage.setItem("pulse-quick-note", quickScratchpad.value);
        } catch (err) {
            /* Ignore storage errors */
        }
    });
}

if (clearScratchpadBtn && quickScratchpad) {
    clearScratchpadBtn.addEventListener("click", () => {
        quickScratchpad.value = "";
        try {
            localStorage.removeItem("pulse-quick-note");
        } catch (err) {
            /* Ignore storage errors */
        }
    });
}

/* --- WIDGET 2: FOCUS TIMER (25:00) --- */
const focusTimerDisplay = document.getElementById("focusTimerDisplay");
const focusTimerStatus = document.getElementById("focusTimerStatus");
const focusStartPauseBtn = document.getElementById("focusStartPauseBtn");
const focusResetBtn = document.getElementById("focusResetBtn");

if (focusTimerDisplay && focusStartPauseBtn && focusResetBtn) {
    const DEFAULT_SECONDS = 25 * 60;
    let remainingSeconds = DEFAULT_SECONDS;
    let focusInterval = null;
    let focusRunning = false;

    function renderFocusTimer() {
        const mins = String(Math.floor(remainingSeconds / 60)).padStart(2, "0");
        const secs = String(remainingSeconds % 60).padStart(2, "0");
        focusTimerDisplay.textContent = `${mins}:${secs}`;
    }

    function stopFocusInterval() {
        if (focusInterval) {
            clearInterval(focusInterval);
            focusInterval = null;
        }
        focusRunning = false;
        focusStartPauseBtn.textContent = "Start";
    }

    focusStartPauseBtn.addEventListener("click", () => {
        if (focusRunning) {
            stopFocusInterval();
            if (focusTimerStatus) focusTimerStatus.textContent = "PAUSED";
            return;
        }

        focusRunning = true;
        focusStartPauseBtn.textContent = "Pause";
        if (focusTimerStatus) focusTimerStatus.textContent = "FOCUSING...";

        focusInterval = setInterval(() => {
            if (remainingSeconds > 0) {
                remainingSeconds--;
                renderFocusTimer();
            } else {
                stopFocusInterval();
                if (focusTimerStatus) focusTimerStatus.textContent = "SESSION DONE!";
            }
        }, 1000);
    });

    focusResetBtn.addEventListener("click", () => {
        stopFocusInterval();
        remainingSeconds = DEFAULT_SECONDS;
        renderFocusTimer();
        if (focusTimerStatus) focusTimerStatus.textContent = "READY (25m)";
    });

    renderFocusTimer();
}

/* =========================================================
   CONTACT QUICK ACTIONS (COPY & WINDOW SHORTCUTS)
========================================================= */

document.querySelectorAll(".copy-contact-btn[data-copy]").forEach(btn => {
    btn.addEventListener("click", async () => {
        const value = btn.dataset.copy;
        if (!value) return;

        const originalText = btn.textContent;
        try {
            await navigator.clipboard.writeText(value);
            btn.textContent = "Copied!";
        } catch (err) {
            const temp = document.createElement("textarea");
            temp.value = value;
            document.body.appendChild(temp);
            temp.select();
            document.execCommand("copy");
            temp.remove();
            btn.textContent = "Copied!";
        }

        setTimeout(() => {
            btn.textContent = originalText;
        }, 1600);
    });
});

document.querySelectorAll("[data-open-window]").forEach(btn => {
    btn.addEventListener("click", () => {
        const targetWindow = btn.dataset.openWindow;
        if (targetWindow && typeof openWindow === "function") {
            openWindow(targetWindow);
        }
    });
});

/* =========================================================
   PULSE OS - MINI GAMES LOGIC
========================================================= */

// --- 1. SNAKE GAME LOGIC (KEYBOARD + SWIPE + MOBILE D-PAD) ---
const snakeCanvas = document.getElementById("snakeCanvas");
if (snakeCanvas) {
    const sCtx = snakeCanvas.getContext("2d");
    const snakeScoreEl = document.getElementById("snakeScore");
    const snakeStartBtn = document.getElementById("snakeStartBtn");

    const gridSize = 10;
    const cols = snakeCanvas.width / gridSize;
    const rows = snakeCanvas.height / gridSize;

    let snake = [{ x: 150, y: 150 }];
    let food = { x: 80, y: 80 };
    let dx = gridSize;
    let dy = 0;
    let score = 0;
    let gameInterval = null;
    let isRunning = false;
    let directionChangedThisTick = false;

    function createFood() {
        let candidate;
        let onSnake = true;

        while (onSnake) {
            candidate = {
                x: Math.floor(Math.random() * cols) * gridSize,
                y: Math.floor(Math.random() * rows) * gridSize
            };
            onSnake = snake.some(part => part.x === candidate.x && part.y === candidate.y);
        }
        food = candidate;
    }

    function setDirection(newDx, newDy) {
        if (!isRunning || directionChangedThisTick) return;

        const isOppositeX = newDx !== 0 && dx === -newDx;
        const isOppositeY = newDy !== 0 && dy === -newDy;
        if (isOppositeX || isOppositeY) return;

        dx = newDx;
        dy = newDy;
        directionChangedThisTick = true;
    }

    function drawGame() {
        if (!sCtx) return;

        sCtx.fillStyle = "#05080c";
        sCtx.fillRect(0, 0, snakeCanvas.width, snakeCanvas.height);

        sCtx.fillStyle = "#fb7185";
        sCtx.shadowBlur = 10;
        sCtx.shadowColor = "#fb7185";
        sCtx.fillRect(food.x, food.y, gridSize - 1, gridSize - 1);

        sCtx.fillStyle = "#34d399";
        sCtx.shadowBlur = 10;
        sCtx.shadowColor = "#34d399";
        snake.forEach((part, idx) => {
            sCtx.fillStyle = idx === 0 ? "#6ee7b7" : "#34d399";
            sCtx.fillRect(part.x, part.y, gridSize - 1, gridSize - 1);
        });
        sCtx.shadowBlur = 0;
    }

    function endSnakeGame() {
        if (gameInterval) clearInterval(gameInterval);
        gameInterval = null;
        isRunning = false;
        if (snakeScoreEl) {
            snakeScoreEl.textContent = `${score} (Game Over)`;
        }

        // GameLink.js sends the score to the server when the player is logged in
        window.dispatchEvent(new CustomEvent("pulse:snake-end", { detail: { score } }));
    }

    function updateSnake() {
        directionChangedThisTick = false;
        const head = { x: snake[0].x + dx, y: snake[0].y + dy };

        if (head.x < 0 || head.x >= snakeCanvas.width || head.y < 0 || head.y >= snakeCanvas.height) {
            endSnakeGame();
            return;
        }

        const hitSelf = snake.some(part => part.x === head.x && part.y === head.y);
        if (hitSelf) {
            endSnakeGame();
            return;
        }

        snake.unshift(head);

        if (head.x === food.x && head.y === food.y) {
            score += 10;
            if (snakeScoreEl) snakeScoreEl.textContent = score;
            createFood();
        } else {
            snake.pop();
        }
    }

    function mainSnake() {
        if (!isRunning) return;
        updateSnake();
        drawGame();
    }

    function startSnakeGame() {
        snake = [{ x: 150, y: 150 }];
        dx = gridSize;
        dy = 0;
        score = 0;
        directionChangedThisTick = false;
        if (snakeScoreEl) snakeScoreEl.textContent = score;
        createFood();
        if (gameInterval) clearInterval(gameInterval);
        isRunning = true;
        drawGame();
        gameInterval = setInterval(mainSnake, 110);

        window.dispatchEvent(new CustomEvent("pulse:snake-start"));
    }

    /*
       Logged-in players first get a game session from the server (GameLink.js).
       That step never holds the game back for long and never stops it.
    */
    let snakeStarting = false;

    async function requestSnakeStart() {
        if (snakeStarting) return;
        snakeStarting = true;

        try {
            if (typeof PulseGameLink !== "undefined") await PulseGameLink.beforeSnakeStart();
        } finally {
            snakeStarting = false;
        }
        startSnakeGame();
    }

    if (snakeStartBtn) {
        snakeStartBtn.addEventListener("click", requestSnakeStart);
    }

    document.addEventListener("keydown", e => {
        if (!isRunning) return;
        if (e.key === "ArrowLeft") {
            e.preventDefault();
            setDirection(-gridSize, 0);
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setDirection(0, -gridSize);
        } else if (e.key === "ArrowRight") {
            e.preventDefault();
            setDirection(gridSize, 0);
        } else if (e.key === "ArrowDown") {
            e.preventDefault();
            setDirection(0, gridSize);
        }
    });

    let touchStartX = 0;
    let touchStartY = 0;

    snakeCanvas.addEventListener("touchstart", e => {
        if (!e.touches || e.touches.length === 0) return;
        e.preventDefault();
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
    }, { passive: false });

    snakeCanvas.addEventListener("touchmove", e => {
        if (!e.touches || e.touches.length === 0) return;
        e.preventDefault();
        const deltaX = e.touches[0].clientX - touchStartX;
        const deltaY = e.touches[0].clientY - touchStartY;
        const threshold = 22;

        if (Math.abs(deltaX) > threshold || Math.abs(deltaY) > threshold) {
            if (Math.abs(deltaX) > Math.abs(deltaY)) {
                setDirection(deltaX > 0 ? gridSize : -gridSize, 0);
            } else {
                setDirection(0, deltaY > 0 ? gridSize : -gridSize);
            }
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
        }
    }, { passive: false });

    document.querySelectorAll(".snake-dir-btn[data-dir]").forEach(btn => {
        btn.addEventListener("click", e => {
            e.preventDefault();
            const dir = btn.dataset.dir;
            if (dir === "up") setDirection(0, -gridSize);
            if (dir === "down") setDirection(0, gridSize);
            if (dir === "left") setDirection(-gridSize, 0);
            if (dir === "right") setDirection(gridSize, 0);
        });
    });

    drawGame();
}

/* =========================================================
   TIC-TAC-TOE LOGIC (WITH AI BOT OPPONENT)
========================================================= */
const tttBoard = document.getElementById("tttBoard");
if (tttBoard) {
    const cells = document.querySelectorAll(".ttt-cell");
    const tttStatus = document.getElementById("tttStatus");
    const tttReset = document.getElementById("tttReset");
    let board = ["", "", "", "", "", "", "", "", ""];
    let isGameActive = true;

    const winningConditions = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8],
        [0, 3, 6], [1, 4, 7], [2, 5, 8],
        [0, 4, 8], [2, 4, 6]
    ];

    function checkWinner(currentBoard) {
        for (const condition of winningConditions) {
            const [a, b, c] = [currentBoard[condition[0]], currentBoard[condition[1]], currentBoard[condition[2]]];
            if (a && a === b && b === c) return a;
        }
        if (!currentBoard.includes("")) return "tie";
        return null;
    }

    function aiMove() {
        if (!isGameActive) return;

        const emptyCells = [];
        board.forEach((val, idx) => {
            if (val === "") emptyCells.push(idx);
        });
        if (emptyCells.length === 0) return;

        let move = null;

        for (const idx of emptyCells) {
            board[idx] = "O";
            if (checkWinner(board) === "O") {
                move = idx;
                board[idx] = "";
                break;
            }
            board[idx] = "";
        }

        if (move === null) {
            for (const idx of emptyCells) {
                board[idx] = "X";
                if (checkWinner(board) === "X") {
                    move = idx;
                    board[idx] = "";
                    break;
                }
                board[idx] = "";
            }
        }

        if (move === null && board[4] === "") {
            move = 4;
        }

        if (move === null) {
            move = emptyCells[Math.floor(Math.random() * emptyCells.length)];
        }

        board[move] = "O";
        cells[move].textContent = "O";
        cells[move].style.color = "#d4af37";

        const result = checkWinner(board);
        if (result === "O") {
            if (tttStatus) tttStatus.textContent = "AI Bot Wins! 🤖";
            isGameActive = false;
        } else if (result === "tie") {
            if (tttStatus) tttStatus.textContent = "Game Draw! 🤝";
            isGameActive = false;
        } else {
            if (tttStatus) tttStatus.textContent = "Your Turn (X)";
        }
    }

    cells.forEach(cell => {
        cell.addEventListener("click", () => {
            const index = Number(cell.dataset.index);
            if (Number.isNaN(index) || board[index] !== "" || !isGameActive) return;

            board[index] = "X";
            cell.textContent = "X";
            cell.style.color = "#22d3ee";

            const result = checkWinner(board);
            if (result === "X") {
                if (tttStatus) tttStatus.textContent = "You Win! 🎉";
                isGameActive = false;
                return;
            } else if (result === "tie") {
                if (tttStatus) tttStatus.textContent = "Game Draw! 🤝";
                isGameActive = false;
                return;
            }

            if (tttStatus) tttStatus.textContent = "AI is thinking...";
            isGameActive = false;

            setTimeout(() => {
                isGameActive = true;
                aiMove();
            }, 450);
        });
    });

    if (tttReset) {
        tttReset.addEventListener("click", () => {
            board = ["", "", "", "", "", "", "", "", ""];
            isGameActive = true;
            if (tttStatus) tttStatus.textContent = "Your Turn (X)";
            cells.forEach(cell => {
                cell.textContent = "";
            });
        });
    }
}

// --- 3. CYBER GUESS NUMBER LOGIC (ANIMATED & RADAR FEEDBACK) ---
const guessBtn = document.getElementById("guessBtn");
if (guessBtn) {
    const guessInput = document.getElementById("guessInput");
    const guessMessage = document.getElementById("guessMessage");
    const guessCard = document.getElementById("cyberGuessCard");
    const guessAttemptsBadge = document.getElementById("guessAttemptsBadge");
    const guessProximityBar = document.getElementById("guessProximityBar");
    const guessHistory = document.getElementById("guessHistory");

    const MAX_ATTEMPTS = 5;
    let secretNum = Math.floor(Math.random() * 50) + 1;
    let attempts = MAX_ATTEMPTS;
    let probes = [];

    function pulseCardAnimation(type) {
        if (!guessCard) return;
        if (type === "shake") {
            guessCard.style.borderColor = "rgba(251, 113, 133, 0.6)";
            guessCard.style.transform = "translateX(-6px)";
            setTimeout(() => {
                if (guessCard) guessCard.style.transform = "translateX(6px)";
            }, 70);
            setTimeout(() => {
                if (guessCard) guessCard.style.transform = "translateX(0)";
            }, 140);
            setTimeout(() => {
                if (guessCard) guessCard.style.borderColor = "rgba(192, 132, 252, 0.28)";
            }, 350);
        } else if (type === "win") {
            guessCard.style.borderColor = "rgba(52, 211, 153, 0.75)";
            guessCard.style.boxShadow = "0 20px 55px rgba(16, 185, 129, 0.22), 0 0 28px rgba(52, 211, 153, 0.2)";
            setTimeout(() => {
                if (guessCard) {
                    guessCard.style.borderColor = "rgba(192, 132, 252, 0.28)";
                    guessCard.style.boxShadow = "0 20px 50px rgba(0, 0, 0, 0.5), inset 0 1px rgba(255, 255, 255, 0.05)";
                }
            }, 1400);
        }
    }

    function renderGuessHistory() {
        if (!guessHistory) return;
        if (probes.length === 0) {
            guessHistory.innerHTML = `<span style="color: var(--text-muted);">No probes sent yet</span>`;
            return;
        }
        guessHistory.innerHTML = probes
            .map(p => {
                const color = p.dir === "hit" ? "#34d399" : p.dir === "low" ? "#38bdf8" : "#f472b6";
                const icon = p.dir === "hit" ? "✓" : p.dir === "low" ? "↑" : "↓";
                return `<span style="padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.1); background: rgba(255,255,255,0.04); color: ${color};">${p.val} ${icon}</span>`;
            })
            .join("");
    }

    function updateProximity(val) {
        if (!guessProximityBar) return;
        const maxDiff = 49;
        const diff = Math.min(maxDiff, Math.abs(secretNum - val));
        const pct = Math.max(8, Math.round(((maxDiff - diff) / maxDiff) * 100));
        guessProximityBar.style.width = `${pct}%`;
    }

    function resetGuessGame(msg) {
        if (typeof PulseGameLink !== "undefined") PulseGameLink.onGuessRoundReset();

        secretNum = Math.floor(Math.random() * 50) + 1;
        attempts = MAX_ATTEMPTS;
        probes = [];
        if (guessAttemptsBadge) guessAttemptsBadge.textContent = `ATTEMPTS: ${attempts} / ${MAX_ATTEMPTS}`;
        if (guessProximityBar) guessProximityBar.style.width = "0%";
        renderGuessHistory();
        if (guessMessage) {
            guessMessage.textContent = msg;
            guessMessage.style.color = "var(--gold-light)";
        }
    }

    /*
       Ranked mode (logged in): GameLink.js draws the SERVER's answers through this
       small interface. The secret number then exists only on the server.
    */
    window.PulseGuessUI = {
        setAttempts(left) {
            attempts = left;
            if (guessAttemptsBadge) guessAttemptsBadge.textContent = `ATTEMPTS: ${left} / ${MAX_ATTEMPTS}`;
        },
        addProbe(val, dir) {
            probes.push({ val, dir });
            renderGuessHistory();
        },
        setMessage(text, color) {
            if (!guessMessage) return;
            guessMessage.textContent = text;
            guessMessage.style.color = color;
        },
        setProximity(percent) {
            if (guessProximityBar) guessProximityBar.style.width = `${percent}%`;
        },
        animate: pulseCardAnimation,
        reset: resetGuessGame
    };

    function handleGuessSubmit() {
        if (!guessInput) return;
        const val = parseInt(guessInput.value, 10);

        if (Number.isNaN(val) || val < 1 || val > 50) {
            pulseCardAnimation("shake");
            if (guessMessage) {
                guessMessage.textContent = "INVALID INPUT • ENTER [01 - 50]";
                guessMessage.style.color = "#fb7185";
            }
            return;
        }

        // Logged in: the server holds the secret and judges the guess
        if (typeof PulseGameLink !== "undefined" && PulseGameLink.guessIsRanked()) {
            PulseGameLink.guessSubmit(val);
            guessInput.value = "";
            guessInput.focus();
            return;
        }

        attempts--;
        if (guessAttemptsBadge) {
            guessAttemptsBadge.textContent = `ATTEMPTS: ${attempts} / ${MAX_ATTEMPTS}`;
        }

        if (val === secretNum) {
            probes.push({ val, dir: "hit" });
            renderGuessHistory();
            if (guessProximityBar) guessProximityBar.style.width = "100%";
            pulseCardAnimation("win");
            if (guessMessage) {
                guessMessage.textContent = `ACCESS GRANTED • CODE [${secretNum}] CRACKED 🔓`;
                guessMessage.style.color = "#34d399";
            }
            setTimeout(() => resetGuessGame("SYSTEM RE-LOCKED • NEW PASSCODE READY"), 3500);
        } else if (attempts <= 0) {
            probes.push({ val, dir: val < secretNum ? "low" : "high" });
            renderGuessHistory();
            pulseCardAnimation("shake");
            if (guessMessage) {
                guessMessage.textContent = `LOCKOUT • TARGET WAS [${secretNum}] ❌`;
                guessMessage.style.color = "#fb7185";
            }
            setTimeout(() => resetGuessGame("SYSTEM RE-LOCKED • TRY AGAIN"), 3500);
        } else if (val < secretNum) {
            probes.push({ val, dir: "low" });
            renderGuessHistory();
            updateProximity(val);
            pulseCardAnimation("shake");
            if (guessMessage) {
                guessMessage.textContent = `SIGNAL TOO LOW • GO HIGHER 🔼`;
                guessMessage.style.color = "#38bdf8";
            }
        } else {
            probes.push({ val, dir: "high" });
            renderGuessHistory();
            updateProximity(val);
            pulseCardAnimation("shake");
            if (guessMessage) {
                guessMessage.textContent = `SIGNAL TOO HIGH • GO LOWER 🔽`;
                guessMessage.style.color = "#f472b6";
            }
        }

        guessInput.value = "";
        guessInput.focus();
    }

    guessBtn.addEventListener("click", handleGuessSubmit);
    guessInput?.addEventListener("keydown", e => {
        if (e.key === "Enter") {
            e.preventDefault();
            handleGuessSubmit();
        }
    });
}

/* =========================================================
   TASKBAR (PINNED APPS + RUNNING APPS)
   - Pinned apps always stay on the taskbar.
   - An app that is not pinned shows up only while its window is open
     (or minimized) and disappears when it is closed.
========================================================= */

/* Windows that are open or minimized. Kept up to date by updateTaskbar() in Main.js */
const runningApps = new Set();

function loadTaskbarPins() {
    try {
        const raw = localStorage.getItem(TASKBAR_PINS_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                return parsed.filter((id, idx) => isAppPinnable(id) && parsed.indexOf(id) === idx);
            }
        }
    } catch (err) {
        /* Ignore storage errors and use the defaults */
    }
    return [...DEFAULT_TASKBAR_PINS];
}

let taskbarPins = loadTaskbarPins();

function saveTaskbarPins() {
    try {
        localStorage.setItem(TASKBAR_PINS_KEY, JSON.stringify(taskbarPins));
    } catch (err) {
        /* Ignore storage errors */
    }
}

function isAppPinned(appId) {
    return taskbarPins.includes(appId);
}

function pinAppToTaskbar(appId) {
    if (!isAppPinnable(appId) || isAppPinned(appId)) return;
    taskbarPins.push(appId);
    saveTaskbarPins();
    renderTaskbar();
}

function unpinAppFromTaskbar(appId) {
    if (!isAppPinned(appId)) return;
    taskbarPins = taskbarPins.filter(id => id !== appId);
    saveTaskbarPins();
    renderTaskbar();
}

function resetTaskbarPinsToDefault() {
    taskbarPins = [...DEFAULT_TASKBAR_PINS];
    saveTaskbarPins();
    renderTaskbar();
}

/* `activeWindow` lives in Main.js, which loads after this file */
function getFocusedWindowElement() {
    return typeof activeWindow !== "undefined" ? activeWindow : null;
}

function renderTaskbar() {
    const container = document.getElementById("taskbarApps");
    if (!container) return;

    const focusedWindow = getFocusedWindowElement();
    const runningNotPinned = Array.from(runningApps).filter(id => !taskbarPins.includes(id));
    const orderedApps = [...taskbarPins, ...runningNotPinned];

    container.innerHTML = "";

    orderedApps.forEach(appId => {
        const info = APP_REGISTRY[appId];
        if (!info) return;

        const windowEl = document.getElementById(`window-${appId}`);
        const isRunning = runningApps.has(appId);
        const isFocused = Boolean(windowEl && windowEl.classList.contains("open") && focusedWindow === windowEl);

        const button = document.createElement("button");
        button.type = "button";
        button.className = "taskbar-app";
        button.dataset.app = appId;
        button.title = info.label;
        button.innerHTML = info.icon;

        if (isRunning) button.classList.add("active");
        if (isFocused) button.classList.add("is-focused");

        container.appendChild(button);
    });
}

function handleTaskbarAppClick(appId) {
    const target = document.getElementById(`window-${appId}`);
    if (!target) return;

    const isOpen = target.classList.contains("open");

    if (!isOpen) {
        openWindow(appId);
    } else if (getFocusedWindowElement() === target) {
        minimizeWindow(target);
    } else {
        bringToFront(target);
    }
}

document.getElementById("taskbarApps")?.addEventListener("click", e => {
    const button = e.target.closest(".taskbar-app");
    if (!button) return;

    closeStartMenu();
    handleTaskbarAppClick(button.dataset.app);
});

/* =========================================================
   START MENU (WINDOWS 11 STYLE)
   Search box on top, pinned apps, recommended items,
   power button at the bottom.
========================================================= */

const startMenuBtn = document.getElementById("startMenuBtn");
const startMenu = document.getElementById("startMenu");
const startSearchInput = document.getElementById("startSearchInput");
const startMenuBody = document.getElementById("startMenuBody");
const startPowerBtn = document.getElementById("startPowerBtn");
const startPowerMenu = document.getElementById("startPowerMenu");
const restartSysBtn = document.getElementById("restartSysBtn");
const shutdownSysBtn = document.getElementById("shutdownSysBtn");

let startHighlightIndex = 0;

function isStartMenuOpen() {
    return Boolean(startMenu) && !startMenu.classList.contains("hidden");
}

/* One row / tile in the Start menu. `kind` is "app" | "folder" | "note" */
function buildStartEntryHtml(entry, variant) {
    const ctxKind = entry.kind === "app" ? "system-app" : entry.kind;

    return `
        <button type="button"
                class="${variant}"
                data-open-kind="${entry.kind}"
                data-open-id="${entry.id}"
                data-ctx-kind="${ctxKind}"
                data-ctx-id="${entry.id}">
            <span class="start-entry-icon">${entry.icon}</span>
            <span class="start-entry-text">
                <strong>${escapeHtml(entry.name)}</strong>
                ${variant === "start-result" ? `<small>${escapeHtml(entry.typeLabel)}</small>` : ""}
            </span>
        </button>
    `;
}

function getStartPinnedApps() {
    return SYSTEM_APPS_LIST.map(app => ({
        kind: "app",
        id: app.id,
        icon: app.icon,
        name: app.label,
        typeLabel: "App"
    }));
}

/* Latest folders and notes, shown under "Recommended" */
function getStartRecommendedItems() {
    const folders = vfsState.folders.map(f => ({
        kind: "folder", id: f.id, icon: "📂", name: f.name, typeLabel: "Folder"
    }));
    const notes = vfsState.notes.map(n => ({
        kind: "note", id: n.id, icon: "📝", name: `${n.name}.txt`, typeLabel: "Note"
    }));

    return [...notes.reverse(), ...folders.reverse()].slice(0, 6);
}

/* Everything the search can find: apps + user folders + user notes */
function getStartSearchableEntries() {
    const apps = [...SYSTEM_APPS_LIST, { id: "pc-properties", ...APP_REGISTRY["pc-properties"] }].map(app => ({
        kind: "app",
        id: app.id,
        icon: app.icon,
        name: app.label,
        typeLabel: "App",
        keywords: app.keywords || []
    }));

    const folders = vfsState.folders.map(f => ({
        kind: "folder", id: f.id, icon: "📂", name: f.name, typeLabel: "Folder", keywords: []
    }));
    const notes = vfsState.notes.map(n => ({
        kind: "note", id: n.id, icon: "📝", name: `${n.name}.txt`, typeLabel: "Note", keywords: []
    }));

    return [...apps, ...folders, ...notes];
}

function scoreStartEntry(entry, query) {
    const name = entry.name.toLowerCase();

    if (name === query) return 100;
    if (name.startsWith(query)) return 80;
    if (name.split(/[\s._-]+/).some(word => word.startsWith(query))) return 60;
    if (name.includes(query)) return 40;
    if (entry.keywords.some(word => word.toLowerCase().includes(query))) return 20;
    return 0;
}

function searchStartEntries(rawQuery) {
    const query = rawQuery.trim().toLowerCase();
    if (!query) return [];

    return getStartSearchableEntries()
        .map(entry => ({ entry, score: scoreStartEntry(entry, query) }))
        .filter(result => result.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 12)
        .map(result => result.entry);
}

function renderStartMenu(query = "") {
    if (!startMenuBody) return;

    const trimmed = query.trim();
    startHighlightIndex = 0;

    // ----- Search results -----
    if (trimmed) {
        const results = searchStartEntries(trimmed);

        if (results.length === 0) {
            startMenuBody.innerHTML = `<div class="start-empty" dir="rtl">نتیجه‌ای برای «${escapeHtml(trimmed)}» پیدا نشد.</div>`;
            return;
        }

        const [best, ...others] = results;
        const groups = [
            { title: "Apps", kind: "app" },
            { title: "Folders", kind: "folder" },
            { title: "Notes", kind: "note" }
        ];

        const groupsHtml = groups
            .map(group => {
                const rows = others.filter(entry => entry.kind === group.kind);
                if (rows.length === 0) return "";
                return `
                    <div class="start-section-title">${group.title}</div>
                    <div class="start-result-list">${rows.map(entry => buildStartEntryHtml(entry, "start-result")).join("")}</div>
                `;
            })
            .join("");

        startMenuBody.innerHTML = `
            <div class="start-section-title">Best match</div>
            <div class="start-result-list">${buildStartEntryHtml(best, "start-result")}</div>
            ${groupsHtml}
        `;

        updateStartHighlight();
        return;
    }

    // ----- Default view: pinned + recommended -----
    const pinnedHtml = getStartPinnedApps()
        .map(entry => buildStartEntryHtml(entry, "start-app-item"))
        .join("");

    const recommended = getStartRecommendedItems();
    const recommendedHtml = recommended.length
        ? `
            <div class="start-section-title">Recommended</div>
            <div class="start-recommended-grid">
                ${recommended.map(entry => buildStartEntryHtml(entry, "start-recommended-item")).join("")}
            </div>
        `
        : "";

    startMenuBody.innerHTML = `
        <div class="start-section-title">Pinned</div>
        <div class="start-pinned-grid">${pinnedHtml}</div>
        ${recommendedHtml}
    `;
}

function updateStartHighlight() {
    if (!startMenuBody) return;

    const rows = startMenuBody.querySelectorAll(".start-result");
    rows.forEach((row, idx) => row.classList.toggle("is-highlighted", idx === startHighlightIndex));
    rows[startHighlightIndex]?.scrollIntoView({ block: "nearest" });
}

function openStartMenu() {
    if (!startMenu) return;

    hidePulseContextMenu();
    startMenu.classList.remove("hidden");
    startMenuBtn?.classList.add("is-open");

    if (startSearchInput) startSearchInput.value = "";
    renderStartMenu("");

    // On phones, focusing the field would instantly open the keyboard
    if (!isMobileViewport()) {
        setTimeout(() => startSearchInput?.focus(), 30);
    }
}

function closeStartMenu() {
    if (!startMenu) return;

    startMenu.classList.add("hidden");
    startPowerMenu?.classList.add("hidden");
    startMenuBtn?.classList.remove("is-open");
}

function openStartEntry(kind, id) {
    closeStartMenu();

    if (kind === "app" && typeof openWindow === "function") openWindow(id);
    else if (kind === "folder") openFolderViewer(id);
    else if (kind === "note") openNoteEditor(id);
}

if (startMenuBtn && startMenu) {
    startMenuBtn.addEventListener("click", e => {
        e.stopPropagation();
        if (isStartMenuOpen()) closeStartMenu();
        else openStartMenu();
    });

    startMenuBody?.addEventListener("click", e => {
        const entry = e.target.closest("[data-open-kind]");
        if (!entry) return;
        openStartEntry(entry.dataset.openKind, entry.dataset.openId);
    });

    startSearchInput?.addEventListener("input", () => {
        renderStartMenu(startSearchInput.value);
    });

    startSearchInput?.addEventListener("keydown", e => {
        const rows = startMenuBody ? startMenuBody.querySelectorAll(".start-result") : [];

        if (e.key === "ArrowDown" && rows.length) {
            e.preventDefault();
            startHighlightIndex = (startHighlightIndex + 1) % rows.length;
            updateStartHighlight();
        } else if (e.key === "ArrowUp" && rows.length) {
            e.preventDefault();
            startHighlightIndex = (startHighlightIndex - 1 + rows.length) % rows.length;
            updateStartHighlight();
        } else if (e.key === "Enter") {
            e.preventDefault();
            const row = rows[startHighlightIndex];
            if (row) openStartEntry(row.dataset.openKind, row.dataset.openId);
        } else if (e.key === "Escape") {
            e.preventDefault();
            closeStartMenu();
        }
    });

    // Click anywhere else closes the Start menu
    document.addEventListener("click", e => {
        if (!isStartMenuOpen()) return;
        if (startMenu.contains(e.target) || startMenuBtn.contains(e.target)) return;
        if (e.target.closest("#pulseContextMenu")) return;
        closeStartMenu();
    });

    document.addEventListener("keydown", e => {
        if (e.key === "Escape" && isStartMenuOpen()) closeStartMenu();
    });
}

/* =========================================================
   POWER MENU & SHUTDOWN / RESTART LOGIC
========================================================= */

startPowerBtn?.addEventListener("click", e => {
    e.stopPropagation();
    startPowerMenu?.classList.toggle("hidden");
});

startMenu?.addEventListener("click", e => {
    // Clicking inside the Start menu (but not on the power area) closes the power popup
    if (!e.target.closest(".start-power-wrap")) {
        startPowerMenu?.classList.add("hidden");
    }
});

if (restartSysBtn) {
    restartSysBtn.addEventListener("click", () => {
        location.reload();
    });
}

if (shutdownSysBtn) {
    shutdownSysBtn.addEventListener("click", () => {
        closeStartMenu();

        let overlay = document.querySelector(".shutdown-overlay");
        if (!overlay) {
            overlay = document.createElement("div");
            overlay.className = "shutdown-overlay";
            overlay.innerHTML = `
                <div style="font-family: var(--font-code); color: var(--gold); font-size: 14px; letter-spacing: 0.15em;">
                    SHUTTING DOWN PULSE OS...
                </div>
                <button id="powerOnBtn" type="button" style="margin-top: 20px; padding: 12px 24px; background: rgba(34, 211, 238, 0.15); border: 1px solid var(--cyan); color: var(--cyan); border-radius: 10px; font-family: var(--font-code); cursor: pointer; font-size: 11px; display: none;">
                    ⏻ POWER ON
                </button>
            `;
            document.body.appendChild(overlay);
        }

        setTimeout(() => overlay.classList.add("is-active"), 50);

        setTimeout(() => {
            const txt = overlay.querySelector("div");
            const btn = overlay.querySelector("#powerOnBtn");
            if (txt) {
                txt.textContent = "SYSTEM OFF";
                txt.style.color = "rgba(255,255,255,0.2)";
            }
            if (btn) {
                btn.style.display = "block";
                btn.addEventListener("click", () => location.reload());
            }
        }, 1800);
    });
}

/* First draw of the taskbar */
renderTaskbar();

/* =========================================================
   USAGE GUIDES (opened from the two buttons in Settings)
   - PC / laptop guide
   - Mobile guide
========================================================= */

function bindGuide({ openButtonId, guideId, closeButtonId, gotItButtonId }) {
    const guide = document.getElementById(guideId);
    const openBtn = document.getElementById(openButtonId);

    if (!guide || !openBtn) return;

    function openGuide() {
        guide.classList.add("is-visible");
        guide.setAttribute("aria-hidden", "false");
    }

    function closeGuide() {
        guide.classList.remove("is-visible");
        guide.setAttribute("aria-hidden", "true");
    }

    openBtn.addEventListener("click", openGuide);
    document.getElementById(closeButtonId)?.addEventListener("click", closeGuide);
    document.getElementById(gotItButtonId)?.addEventListener("click", closeGuide);

    guide.addEventListener("click", e => {
        if (e.target === guide) closeGuide();
    });

    document.addEventListener("keydown", e => {
        if (e.key === "Escape" && guide.classList.contains("is-visible")) closeGuide();
    });
}

bindGuide({
    openButtonId: "mobileHelpBtn",
    guideId: "pulseMobileGuide",
    closeButtonId: "pulseMobileGuideClose",
    gotItButtonId: "pulseMobileGuideGotIt"
});

bindGuide({
    openButtonId: "pcHelpBtn",
    guideId: "pulsePcGuide",
    closeButtonId: "pulsePcGuideClose",
    gotItButtonId: "pulsePcGuideGotIt"
});

/* =========================================================
   START MENU: THE USER CARD AT THE BOTTOM
   Shows the logged-in player (or "Guest") and opens the Account app.
========================================================= */

function updateStartUserCard() {
    const avatarEl = document.getElementById("startUserAvatar");
    const nameEl = document.getElementById("startUserName");
    if (!avatarEl || !nameEl) return;

    const authed = typeof PulseAuth !== "undefined" && PulseAuth.isAuthed();

    if (authed) {
        const user = PulseAuth.user;
        avatarEl.innerHTML = PulseAvatar.html(user.avatar, user.username, 28);
        nameEl.textContent = user.username;
    } else {
        avatarEl.textContent = "G";
        nameEl.textContent = "Guest • Sign in";
    }
}

document.getElementById("startUserBtn")?.addEventListener("click", () => {
    closeStartMenu();
    if (typeof PulseAccount !== "undefined") PulseAccount.open();
});

window.addEventListener("pulse:auth-changed", updateStartUserCard);
updateStartUserCard();

/* =========================================================
   NO ZOOM / NO TEXT SELECTION (JS PART)
   Pinch zoom, Ctrl+wheel, Ctrl +/- and text selection are blocked
   everywhere except inside input fields and notes.
========================================================= */

(function lockZoomAndSelection() {
    function isEditable(node) {
        const element = node && node.nodeType === 3 ? node.parentElement : node;
        return Boolean(element && element.closest && element.closest("input, textarea, [contenteditable='true']"));
    }

    // iOS Safari pinch gestures
    ["gesturestart", "gesturechange", "gestureend"].forEach(name => {
        document.addEventListener(name, e => e.preventDefault());
    });

    // Two fingers on the screen = pinch
    document.addEventListener("touchmove", e => {
        if (e.touches.length > 1) e.preventDefault();
    }, { passive: false });

    // Trackpad pinch and Ctrl + mouse wheel
    document.addEventListener("wheel", e => {
        if (e.ctrlKey) e.preventDefault();
    }, { passive: false });

    // Ctrl / Cmd + plus, minus, zero
    document.addEventListener("keydown", e => {
        if ((e.ctrlKey || e.metaKey) && ["+", "-", "=", "_", "0"].includes(e.key)) {
            e.preventDefault();
        }
    });

    document.addEventListener("selectstart", e => {
        if (!isEditable(e.target)) e.preventDefault();
    });

    document.addEventListener("dragstart", e => {
        if (!isEditable(e.target)) e.preventDefault();
    });
})();
