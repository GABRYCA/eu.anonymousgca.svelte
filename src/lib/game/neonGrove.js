/**
 * Neon Grove — a tiny top-down pixel RPG engine (3-level adventure).
 * Pure canvas drawing (no external sprites). Returns a controller for UI binding.
 * Persistent progression (stats, unlocks, victories) lives in localStorage
 * via `src/lib/game/save.js` and is only cleared when the player asks.
 */

import {T, SOLID, MAP_W, MAP_H, TILE, SCALE, LEVELS, ENEMIES, SHOP} from './levels.js';
import {SAVE_KEY, readSave, writeSave, clearSave} from './save.js';

/** @typedef {'title' | 'play' | 'dialogue' | 'shop' | 'battle' | 'levelcomplete' | 'win' | 'gameover'} GameMode */

export {SAVE_KEY};

const COLORS = {
    grassA: '#2d6a4f',
    grassB: '#40916c',
    path: '#c4a574',
    pathEdge: '#a9845a',
    flower: '#ffcc00',
    flowerCenter: '#ffd60a',
    waterA: '#48cae4',
    waterB: '#0077b6',
    treeTrunk: '#6f4518',
    treeLeaf: '#1b4332',
    treeLeafLite: '#2d6a4f',
    rock: '#6c757d',
    rockLite: '#adb5bd',
    bush: '#52b788',
    portal: '#4c8dff',
    portalCore: '#7fb2ff',
    floor: '#061a3f',
    shadow: 'rgba(0,0,0,0.28)',
    lavaA: '#e63946',
    lavaB: '#7a0e1e',
    lavaCrust: '#ff9e00'
};

const P = {
    skin: '#ffcdb2',
    hat: '#4c8dff',
    hatBand: '#ffcc00',
    shirt: '#00bbf9',
    pants: '#0a2a6b',
    boots: '#3d2914',
    eyes: '#1a1a2e'
};

/** @param {number} min @param {number} max */
function roll(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
}

/**
 * @param {() => void} onHud
 */
export function createNeonGrove(onHud = () => {
}) {
    /** @type {HTMLCanvasElement | null} */
    let canvas = null;
    /** @type {CanvasRenderingContext2D | null} */
    let ctx = null;
    let raf = 0;
    let last = 0;
    let running = false;

    /** @type {GameMode} */
    let mode = 'title';
    let frame = 0;
    let anim = 0;
    let moveCooldown = 0;
    let lavaCooldown = 0;
    let flash = 0;
    /** @type {number} red flash for damage */
    let hurtFlash = 0;
    let message = '';
    let messageTimer = 0;
    let levelBannerTimer = 0;
    /** @type {number} boss charge counter */
    let bossTurns = 0;
    /** Smooth render position of the player, in tile units. */
    let renderX = 11;
    let renderY = 13;
    let reducedMotion = false;
    let fxTimer = 0;
    /** @type {{x:number,y:number}[]} portal tiles of the current level */
    let portalTiles = [];
    /** @type {{x:number,y:number,vx:number,vy:number,life:number,max:number,color:string,size:number,grav:number}[]} world space particles (tile pixels) */
    let particles = [];
    /** @type {{x:number,y:number,vx:number,vy:number,life:number,max:number,color:string,size:number,grav:number}[]} canvas space particles for battle and end screens */
    let screenFx = [];

    const keys = new Set();
    /** @type {Set<string>} */
    const held = new Set();

    // Persistent run stats (carried across levels)
    const player = {
        x: 11,
        y: 13,
        dir: 'down',
        hp: 5,
        maxHp: 5,
        potions: 0,
        coins: 0,
        keysHeld: 0,
        shards: 0, // this level only
        stepsRun: 0,
        killsRun: 0,
        xp: 0,
        playerLevel: 1,
        xpNext: 20
    };

    /** @type {number} index into LEVELS */
    let levelIndex = 0;
    /** @type {number} highest level unlocked (persisted) */
    let unlocked = 0;
    let victories = 0;
    /** @type {number|null} */
    let bestSteps = null;
    /** @type {boolean} */
    let hasSave = false;
    /** @type {string} */
    let saveLabel = '';

    /** @type {{x:number,y:number,kind:string,taken?:boolean,hp?:number,maxHp?:number,name?:string,lines?:string[],atkMin?:number,atkMax?:number,xp?:number,coins?:number,flee?:number,contains?:{potions?:number,coins?:number,heart?:boolean,key?:boolean},locked?:boolean,enemyKind?:string,dropsShard?:boolean}[]} */
    let entities = [];

    /** @type {{speaker:string, lines:string[], index:number, onDone?:()=>void} | null} */
    let dialogue = null;
    /** @type {{name:string, lines:string[]} | null} */
    let shopkeeper = null;

    /** @type {{enemy: (typeof entities)[0], log:string[], playerTurn:boolean, anim:number} | null} */
    let battle = null;

    const quest = {
        talkedToOwl: false,
        complete: false
    };

    /** Snapshot of run stats at level entry (retry checkpoint). */
    let levelEntry = '';

    function notify() {
        onHud();
    }

    function currentLevel() {
        return LEVELS[levelIndex];
    }

    function snapRenderToPlayer() {
        renderX = player.x;
        renderY = player.y;
    }

    function refreshPortalTiles() {
        portalTiles = [];
        const map = currentLevel().map;
        for (let y = 0; y < MAP_H; y++) {
            for (let x = 0; x < MAP_W; x++) {
                if (map[y][x] === T.PORTAL) portalTiles.push({ x, y });
            }
        }
    }

    /**
     * @param {typeof particles} list
     * @param {{x:number,y:number,vx:number,vy:number,life:number,max:number,color:string,size:number,grav:number}} p
     */
    function pushFx(list, p) {
        if (reducedMotion) return;
        list.push(p);
        if (list.length > 170) list.splice(0, list.length - 170);
    }

    /**
     * @param {typeof particles} list
     * @param {number} x
     * @param {number} y
     * @param {string[]} colors
     * @param {number} count
     * @param {{speed?:number,life?:number,size?:number,grav?:number}} [opts]
     */
    function spawnFx(list, x, y, colors, count, opts = {}) {
        const { speed = 28, life = 0.6, size = 2, grav = 0 } = opts;
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const spd = speed * (0.3 + Math.random() * 0.7);
            const ttl = life * (0.6 + Math.random() * 0.7);
            pushFx(list, {
                x,
                y,
                vx: Math.cos(angle) * spd,
                vy: Math.sin(angle) * spd,
                life: ttl,
                max: ttl,
                color: colors[Math.floor(Math.random() * colors.length)],
                size: size * (0.7 + Math.random() * 0.6),
                grav
            });
        }
    }

    /**
     * @param {number} tx
     * @param {number} ty
     * @param {string[]} colors
     * @param {number} count
     * @param {{speed?:number,life?:number,size?:number,grav?:number}} [opts]
     */
    function burstTile(tx, ty, colors, count, opts = {}) {
        spawnFx(particles, tx * TILE + TILE / 2, ty * TILE + TILE / 2, colors, count, opts);
    }

    /** @param {typeof particles} list @param {number} dt */
    function updateFx(list, dt) {
        for (let i = list.length - 1; i >= 0; i--) {
            const p = list[i];
            p.life -= dt;
            if (p.life <= 0) {
                list.splice(i, 1);
                continue;
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += p.grav * dt;
        }
    }

    /** @param {typeof particles} list */
    function drawFxList(list) {
        if (!ctx) return;
        for (const p of list) {
            ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.max));
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
        ctx.globalAlpha = 1;
    }

    /** Ambient sparkles, portal shimmer and victory confetti. No new copy, only pixels. */
    function ambientFx() {
        if (reducedMotion) return;
        if (mode === 'play') {
            if (portalTiles.length && Math.random() < 0.65) {
                const p = portalTiles[Math.floor(Math.random() * portalTiles.length)];
                const ready = player.shards >= currentLevel().shardsNeeded;
                spawnFx(
                    particles,
                    p.x * TILE + TILE / 2 + (Math.random() * 14 - 7),
                    p.y * TILE + TILE / 2 + (Math.random() * 10 - 5),
                    ready ? ['#ffcc00', '#7fb2ff', '#ffffff'] : ['#4c8dff', '#7fb2ff'],
                    1,
                    { speed: 7, life: 0.9, size: 1.6, grav: -6 }
                );
            }
            const loot = entities.filter(
                (e) => !e.taken && (e.kind === 'shard' || e.kind === 'coin' || e.kind === 'heart' || e.kind === 'key')
            );
            if (loot.length && Math.random() < 0.45) {
                const e = loot[Math.floor(Math.random() * loot.length)];
                const colors =
                    e.kind === 'shard'
                        ? ['#7fb2ff', '#ffffff']
                        : e.kind === 'heart'
                            ? ['#ff8fa3', '#ffffff']
                            : ['#ffcc00', '#fff3b0'];
                spawnFx(particles, e.x * TILE + 8, e.y * TILE + 6, colors, 1, {
                    speed: 6,
                    life: 0.7,
                    size: 1.4,
                    grav: -8
                });
            }
        }
        if ((mode === 'win' || mode === 'levelcomplete') && canvas) {
            for (let i = 0; i < 2; i++) {
                const ttl = 1.6 + Math.random() * 0.9;
                pushFx(screenFx, {
                    x: Math.random() * canvas.width,
                    y: -6,
                    vx: Math.random() * 50 - 25,
                    vy: 55 + Math.random() * 70,
                    life: ttl,
                    max: ttl,
                    color: ['#ffcc00', '#4c8dff', '#7fb2ff', '#ffffff'][Math.floor(Math.random() * 4)],
                    size: 3 + Math.random() * 3,
                    grav: 90
                });
            }
        }
    }

    function tileAt(x, y) {
        const map = currentLevel().map;
        if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return T.TREE;
        return map[y][x];
    }

    /** Deep-clone level entities and fill enemy stats. */
    function buildEntities(idx) {
        return LEVELS[idx].entities.map((e) => {
            const copy = JSON.parse(JSON.stringify(e));
            if (['slime', 'wisp', 'golem', 'boss'].includes(copy.kind)) {
                const tune = ENEMIES[/** @type {keyof typeof ENEMIES} */ (copy.enemyKind ?? copy.kind)];
                copy.hp = tune.hp;
                copy.maxHp = tune.hp;
                copy.atkMin = tune.atkMin;
                copy.atkMax = tune.atkMax;
                copy.xp = tune.xp;
                copy.coins = tune.coins;
                copy.flee = tune.flee;
                if (!copy.name) copy.name = copy.kind;
            }
            copy.taken = false;
            return copy;
        });
    }

    function enterLevel(idx, opts = {}) {
        const {keepStats = true, banner = true} = /** @type {{keepStats?:boolean,banner?:boolean}} */ (opts);
        levelIndex = idx;
        const lv = LEVELS[idx];
        if (!keepStats) {
            player.hp = 5;
            player.maxHp = 5;
            player.potions = 0;
            player.coins = 0;
            player.keysHeld = 0;
            player.stepsRun = 0;
            player.killsRun = 0;
            player.xp = 0;
            player.playerLevel = 1;
            player.xpNext = 20;
        }
        player.x = lv.spawn.x;
        player.y = lv.spawn.y;
        player.dir = 'down';
        player.shards = 0;
        quest.talkedToOwl = false;
        quest.complete = false;
        entities = buildEntities(idx);
        snapRenderToPlayer();
        particles = [];
        screenFx = [];
        refreshPortalTiles();
        dialogue = null;
        shopkeeper = null;
        battle = null;
        bossTurns = 0;
        lavaCooldown = 0;
        moveCooldown = 0;
        mode = 'play';
        if (banner) {
            levelBannerTimer = 3.2;
            toast(`${lv.name}. ${lv.hint}`, 3.2);
        }
        levelEntry = JSON.stringify({
            hp: player.hp,
            maxHp: player.maxHp,
            potions: player.potions,
            coins: player.coins,
            keysHeld: player.keysHeld,
            stepsRun: player.stepsRun,
            killsRun: player.killsRun,
            xp: player.xp,
            playerLevel: player.playerLevel,
            xpNext: player.xpNext
        });
        persist();
        notify();
    }

    function resetWorld() {
        startNewRun(0);
    }

    // ——— Saves ———

    function snapshot() {
        return {
            hp: player.hp,
            maxHp: player.maxHp,
            potions: player.potions,
            coins: player.coins,
            keysHeld: player.keysHeld,
            stepsRun: player.stepsRun,
            killsRun: player.killsRun,
            xp: player.xp,
            playerLevel: player.playerLevel,
            xpNext: player.xpNext,
            levelIndex,
            unlocked,
            victories,
            bestSteps,
            shards: player.shards,
            px: player.x,
            py: player.y,
            pdir: player.dir,
            talkedToOwl: quest.talkedToOwl,
            taken: entities.map((e) => !!e.taken),
            enemyHp: entities.map((e) => e.hp ?? null)
        };
    }

    function persist() {
        const ok = writeSave({
            ...snapshot(),
            totalShards: player.stepsRun // reserved
        });
        hasSave = ok || hasSave;
        refreshSaveLabel();
    }

    function refreshSaveLabel() {
        const s = readSave();
        hasSave = !!s;
        if (!s) {
            saveLabel = '';
            return;
        }
        const d = s.timestamp ? new Date(s.timestamp) : null;
        const when = d ? d.toLocaleDateString() : 'saved run';
        const lv = LEVELS[s.levelIndex]?.name ?? `Level ${s.levelIndex + 1}`;
        saveLabel = `${lv} · ${when}`;
    }

    /**
     * @param {Record<string, any>} s
     */
    function restore(s) {
        levelIndex = Math.min(Math.max(0, s.levelIndex | 0), LEVELS.length - 1);
        unlocked = Math.min(Math.max(unlocked, s.unlocked | 0, levelIndex), LEVELS.length - 1);
        if (typeof s.victories === 'number') victories = s.victories;
        if (typeof s.bestSteps === 'number' || s.bestSteps === null) bestSteps = s.bestSteps ?? null;
        player.hp = Math.min(Number(s.hp) || 5, Number(s.maxHp) || 5);
        player.maxHp = Number(s.maxHp) || 5;
        player.potions = Math.max(0, Number(s.potions) || 0);
        player.coins = Math.max(0, Number(s.coins) || 0);
        player.keysHeld = Math.max(0, Number(s.keysHeld) || 0);
        player.stepsRun = Math.max(0, Number(s.stepsRun) || 0);
        player.killsRun = Math.max(0, Number(s.killsRun) || 0);
        player.xp = Math.max(0, Number(s.xp) || 0);
        player.playerLevel = Math.max(1, Number(s.playerLevel) || 1);
        player.xpNext = Math.max(10, Number(s.xpNext) || 20);
        player.shards = Math.max(0, Number(s.shards) || 0);
        entities = buildEntities(levelIndex);
        if (Array.isArray(s.taken)) {
            entities.forEach((e, i) => {
                if (s.taken[i]) e.taken = true;
            });
        }
        if (Array.isArray(s.enemyHp)) {
            entities.forEach((e, i) => {
                if (typeof s.enemyHp[i] === 'number' && e.hp !== undefined) {
                    e.hp = Math.max(0, Math.min(e.maxHp ?? 99, s.enemyHp[i]));
                    if (e.hp <= 0) e.taken = true;
                }
            });
        }
        const lv = LEVELS[levelIndex];
        player.x = Math.min(Math.max(0, Number(s.px) || lv.spawn.x), MAP_W - 1);
        player.y = Math.min(Math.max(0, Number(s.py) || lv.spawn.y), MAP_H - 1);
        player.dir = ['up', 'down', 'left', 'right'].includes(s.pdir) ? s.pdir : 'down';
        if (!isBlocked(player.x, player.y)) {
            // fine
        } else {
            player.x = lv.spawn.x;
            player.y = lv.spawn.y;
        }
        snapRenderToPlayer();
        particles = [];
        screenFx = [];
        refreshPortalTiles();
        quest.talkedToOwl = !!s.talkedToOwl;
        quest.complete = false;
        dialogue = null;
        shopkeeper = null;
        battle = null;
        mode = 'play';
        levelEntry = JSON.stringify({
            hp: player.hp,
            maxHp: player.maxHp,
            potions: player.potions,
            coins: player.coins,
            keysHeld: player.keysHeld,
            stepsRun: player.stepsRun,
            killsRun: player.killsRun,
            xp: player.xp,
            playerLevel: player.playerLevel,
            xpNext: player.xpNext
        });
        levelBannerTimer = 2.5;
        notify();
    }

    function startNewRun(idx = 0) {
        const i = Math.min(Math.max(0, idx), Math.min(unlocked, LEVELS.length - 1));
        if (idx <= unlocked) enterLevel(i);
        else enterLevel(Math.min(unlocked, LEVELS.length - 1));
    }

    function continueFromSave() {
        const s = readSave();
        if (!s) {
            startNewRun(0);
            return;
        }
        restore(s);
    }

    function eraseSave() {
        clearSave();
        hasSave = false;
        saveLabel = '';
        unlocked = 0;
        victories = 0;
        bestSteps = null;
        mode = 'title';
        notify();
    }

    function retryLevel() {
        try {
            const s = JSON.parse(levelEntry || '{}');
            if (s.hp === undefined) {
                enterLevel(levelIndex);
                return;
            }
            player.hp = s.hp;
            player.maxHp = s.maxHp;
            player.potions = s.potions;
            player.coins = s.coins;
            player.keysHeld = s.keysHeld;
            player.stepsRun = s.stepsRun;
            player.killsRun = s.killsRun;
            player.xp = s.xp;
            player.playerLevel = s.playerLevel;
            player.xpNext = s.xpNext;
        } catch {
            /* fall through to fresh entry */
        }
        const lv = LEVELS[levelIndex];
        player.x = lv.spawn.x;
        player.y = lv.spawn.y;
        player.dir = 'down';
        player.shards = 0;
        entities = buildEntities(levelIndex);
        snapRenderToPlayer();
        particles = [];
        screenFx = [];
        refreshPortalTiles();
        dialogue = null;
        shopkeeper = null;
        battle = null;
        mode = 'play';
        levelBannerTimer = 2.2;
        toast('Back on your feet. Potions restocked from checkpoint.', 2.6);
        persist();
        notify();
    }

    function toTitle() {
        persist();
        mode = 'title';
        notify();
    }

    // ——— Movement / interaction ———

    /** Chests stay solid after opening so the opened sprite can never be walked through. */
    function blocksMovement(e) {
        if (e.kind === 'chest') return true;
        return (
                !e.taken &&
                (e.kind === 'npc' ||
                    e.kind === 'shop' ||
                    e.kind === 'slime' ||
                    e.kind === 'wisp' ||
                    e.kind === 'golem' ||
                e.kind === 'boss')
        );
    }

    function isBlocked(x, y) {
        if (SOLID.has(tileAt(x, y))) return true;
        return entities.some((e) => e.x === x && e.y === y && blocksMovement(e));
    }

    function entityAt(x, y) {
        return entities.find((e) => e.x === x && e.y === y && !e.taken) ?? null;
    }

    function isEnemy(e) {
        return !!e && (e.kind === 'slime' || e.kind === 'wisp' || e.kind === 'golem' || e.kind === 'boss');
    }

    function facingCell() {
        let fx = player.x;
        let fy = player.y;
        if (player.dir === 'up') fy -= 1;
        if (player.dir === 'down') fy += 1;
        if (player.dir === 'left') fx -= 1;
        if (player.dir === 'right') fx += 1;
        return {x: fx, y: fy};
    }

    function toast(text, time = 2.2) {
        message = text;
        messageTimer = time;
        notify();
    }

    function gainXp(n) {
        player.xp += n;
        while (player.xp >= player.xpNext) {
            player.xp -= player.xpNext;
            player.playerLevel += 1;
            player.xpNext = 18 + player.playerLevel * 10;
            player.maxHp += 1;
            player.hp = player.maxHp;
            flash = 0.4;
            burstTile(player.x, player.y, ['#4c8dff', '#7fb2ff', '#ffcc00', '#ffffff'], 18, {
                speed: 36,
                life: 0.9,
                size: 2,
                grav: -20
            });
            toast(`Level up! You are now Lv.${player.playerLevel} (HP ${player.maxHp}).`, 2.6);
        }
    }

    function tryMove(dx, dy) {
        if (mode !== 'play' || moveCooldown > 0) return;
        if (dx === 0 && dy === 0) return;

        if (dx < 0) player.dir = 'left';
        if (dx > 0) player.dir = 'right';
        if (dy < 0) player.dir = 'up';
        if (dy > 0) player.dir = 'down';

        const nx = player.x + dx;
        const ny = player.y + dy;
        const target = entityAt(nx, ny);

        if (target && isEnemy(target)) {
            startBattle(target);
            return;
        }

        if (
            target &&
            (target.kind === 'npc' || target.kind === 'shop' || target.kind === 'chest' || target.kind === 'shard')
        ) {
            // bump interact
            interactWith(target);
            moveCooldown = 0.18;
            return;
        }

        if (!isBlocked(nx, ny) && !(nx === player.x && ny === player.y)) {
            // shards, coins, hearts and keys are walkable pickups; everyone else solid
            const solidEntity = entities.some((e) => e.x === nx && e.y === ny && blocksMovement(e));
            if (!SOLID.has(tileAt(nx, ny)) && !solidEntity) {
                player.x = nx;
                player.y = ny;
                player.stepsRun += 1;
                moveCooldown = 0.14;
                spawnFx(particles, nx * TILE + 8, ny * TILE + 13, ['#c4a574', '#a9845a'], 2, {
                    speed: 9,
                    life: 0.35,
                    size: 1.4,
                    grav: 12
                });
                afterStep();
                persist();
                notify();
            }
        }
    }

    function afterStep() {
        // lava burn
        if (tileAt(player.x, player.y) === T.LAVA && lavaCooldown <= 0) {
            lavaCooldown = 0.9;
            player.hp = Math.max(0, player.hp - 1);
            hurtFlash = 0.35;
            flash = 0.2;
            burstTile(player.x, player.y, ['#ff9e00', '#e63946', '#ffd60a'], 8, {
                speed: 24,
                life: 0.55,
                size: 2,
                grav: -26
            });
            if (player.hp <= 0) {
                battle = null;
                mode = 'gameover';
                persist();
                notify();
                return;
            }
            toast(player.hp <= 2 ? 'Lava! Your boots are smoking, heal fast!' : 'Ouch! Molten glitch burns (1 HP).');
        }
        // auto pickups: shards, coins, hearts, keys
        const here = entityAt(player.x, player.y);
        if (here && !here.taken) {
            if (here.kind === 'shard') {
                here.taken = true;
                player.shards += 1;
                const need = currentLevel().shardsNeeded;
                burstTile(player.x, player.y, ['#4c8dff', '#7fb2ff', '#ffffff'], 12, {
                    speed: 30,
                    life: 0.75,
                    size: 2,
                    grav: -12
                });
                toast(`Source Shard collected! (${player.shards}/${need})`);
                flash = 0.35;
                persist();
            } else if (here.kind === 'coin') {
                here.taken = true;
                player.coins += 1;
                burstTile(player.x, player.y, ['#ffcc00', '#fff3b0', '#ffffff'], 8, {
                    speed: 24,
                    life: 0.55,
                    size: 1.8,
                    grav: -8
                });
                toast(`+1 stardust (${player.coins} total).`);
                persist();
            } else if (here.kind === 'heart') {
                here.taken = true;
                player.maxHp += 1;
                player.hp = Math.min(player.maxHp, player.hp + 2);
                burstTile(player.x, player.y, ['#e63946', '#ff8fa3', '#ffffff'], 10, {
                    speed: 26,
                    life: 0.7,
                    size: 2,
                    grav: -14
                });
                flash = 0.3;
                toast(`Heartfruit! Max HP is now ${player.maxHp}.`);
                persist();
            } else if (here.kind === 'key') {
                here.taken = true;
                player.keysHeld += 1;
                burstTile(player.x, player.y, ['#ffcc00', '#fff3b0', '#ffffff'], 9, {
                    speed: 26,
                    life: 0.65,
                    size: 1.8,
                    grav: -10
                });
                toast(`Brass key acquired (${player.keysHeld}). It hums near locked chests.`);
                persist();
            }
        }
        checkTileEvents();
    }

    function checkTileEvents() {
        if (tileAt(player.x, player.y) === T.PORTAL) {
            const need = currentLevel().shardsNeeded;
            if (player.shards >= need) {
                completeLevel();
            } else {
                toast(`Portal hums… need ${need - player.shards} more shard(s).`);
            }
        }
    }

    function completeLevel() {
        burstTile(player.x, player.y, ['#4c8dff', '#7fb2ff', '#ffcc00', '#ffffff'], 20, {
            speed: 40,
            life: 1,
            size: 2,
            grav: -14
        });
        quest.complete = true;
        unlocked = Math.max(unlocked, Math.min(levelIndex + 1, LEVELS.length - 1));
        if (levelIndex >= LEVELS.length - 1) {
            victories += 1;
            if (bestSteps === null || player.stepsRun < bestSteps) bestSteps = player.stepsRun;
            mode = 'win';
        } else {
            mode = 'levelcomplete';
            // small reward for clearing: heal + coins
            player.hp = Math.min(player.maxHp, player.hp + 2);
            player.coins += 3;
        }
        persist();
        notify();
    }

    function nextLevel() {
        if (mode !== 'levelcomplete') return;
        enterLevel(Math.min(levelIndex + 1, LEVELS.length - 1));
    }

    function interact() {
        if (mode === 'title') {
            resetWorld();
            return;
        }
        if (mode === 'win' || mode === 'gameover') {
            mode = 'title';
            notify();
            return;
        }
        if (mode === 'levelcomplete') {
            nextLevel();
            return;
        }
        if (mode === 'shop') {
            closeShop();
            return;
        }
        if (mode === 'dialogue' && dialogue) {
            dialogue.index += 1;
            if (dialogue.index >= dialogue.lines.length) {
                const done = dialogue.onDone;
                dialogue = null;
                if (shopkeeper) {
                    const sk = shopkeeper;
                    shopkeeper = null;
                    openShop(sk.name, sk.lines);
                } else {
                    mode = 'play';
                    done?.();
                }
            }
            notify();
            return;
        }
        if (mode === 'battle' && battle) {
            if (!battle.playerTurn) return;
            playerAttack();
            return;
        }
        if (mode !== 'play') return;

        const {x, y} = facingCell();
        const target = entityAt(x, y);
        if (target) {
            interactWith(target);
            return;
        }
        if (tileAt(player.x, player.y) === T.PORTAL) {
            checkTileEvents();
        } else {
            toast('Nothing here… yet.');
        }
    }

    function interactWith(target) {
        if (target.kind === 'npc') {
            openDialogue(target.name ?? '???', target.lines ?? ['…'], () => {
                if (target.name === 'Owlbit') {
                    if (!quest.talkedToOwl) {
                        quest.talkedToOwl = true;
                        toast('Quest updated: collect 3 Source Shards!');
                    }
                    persist();
                }
            });
            return;
        }
        if (target.kind === 'shop') {
            openDialogue(target.name ?? 'Merchant', target.lines ?? ['…'], undefined, {
                name: target.name ?? 'Merchant',
                lines: target.lines ?? []
            });
            return;
        }
        if (target.kind === 'shard') {
            target.taken = true;
            player.shards += 1;
            const need = currentLevel().shardsNeeded;
            burstTile(target.x, target.y, ['#4c8dff', '#7fb2ff', '#ffffff'], 12, {
                speed: 30,
                life: 0.75,
                size: 2,
                grav: -12
            });
            toast(`Source Shard collected! (${player.shards}/${need})`);
            flash = 0.35;
            persist();
            notify();
            return;
        }
        if (target.kind === 'chest') {
            if (target.locked && player.keysHeld <= 0) {
                toast('Locked tight. A brass key would turn this…');
                notify();
                return;
            }
            if (target.locked) player.keysHeld -= 1;
            target.taken = true;
            const c = target.contains ?? {potions: 1};
            const bits = [];
            if (c.potions) {
                player.potions += c.potions;
                bits.push(`+${c.potions} potion${c.potions > 1 ? 's' : ''}`);
            }
            if (c.coins) {
                player.coins += c.coins;
                bits.push(`+${c.coins} stardust`);
            }
            if (c.key) {
                player.keysHeld += 1;
                bits.push('+1 key');
            }
            if (c.heart) {
                player.maxHp += 1;
                player.hp = Math.min(player.maxHp, player.hp + 2);
                bits.push(`max HP ${player.maxHp}`);
            }
            if (!bits.length) bits.push('empty… the glitch ate it');
            burstTile(target.x, target.y, ['#ffcc00', '#ddb892', '#ffffff'], 12, {
                speed: 28,
                life: 0.7,
                size: 2,
                grav: -16
            });
            toast(`Chest! ${bits.join(' · ')}.`);
            flash = 0.25;
            persist();
            notify();
            return;
        }
        if (isEnemy(target)) {
            startBattle(target);
        }
    }

    /**
     * @param {string} speaker
     * @param {string[]} lines
     * @param {(() => void) | undefined} onDone
     * @param {{name:string,lines:string[]} | undefined} thenShop
     */
    function openDialogue(speaker, lines, onDone, thenShop) {
        dialogue = {speaker, lines, index: 0, onDone};
        shopkeeper = thenShop ?? null;
        mode = 'dialogue';
        notify();
    }

    /** @param {string} name @param {string[]} lines */
    function openShop(name, lines) {
        shopkeeper = {name, lines};
        mode = 'shop';
        notify();
    }

    function closeShop() {
        shopkeeper = null;
        mode = 'play';
        persist();
        notify();
    }

    function buyPotion() {
        if (mode !== 'shop') return;
        if (player.coins < SHOP.potionPrice) {
            toast(`Need ${SHOP.potionPrice} stardust for a potion (you have ${player.coins}).`);
            return;
        }
        player.coins -= SHOP.potionPrice;
        player.potions += 1;
        toast(`Bought a Glow Potion! (${player.potions} total)`);
        persist();
        notify();
    }

    function buyHeart() {
        if (mode !== 'shop') return;
        if (player.coins < SHOP.heartPrice) {
            toast(`Need ${SHOP.heartPrice} stardust for heartfruit (you have ${player.coins}).`);
            return;
        }
        player.coins -= SHOP.heartPrice;
        player.maxHp += 1;
        player.hp = Math.min(player.maxHp, player.hp + 2);
        toast(`Heartfruit! Max HP is now ${player.maxHp}.`);
        persist();
        notify();
    }

    // ——— Battle ———

    function startBattle(enemy) {
        screenFx = [];
        battle = {
            enemy,
            log: [`A wild ${enemy.name ?? 'slime'} wiggles closer!`],
            playerTurn: true,
            anim: 0
        };
        bossTurns = 0;
        mode = 'battle';
        notify();
    }

    function rewardFor(enemy) {
        const xp = enemy.xp ?? 8;
        const coins = enemy.coins ?? 2;
        player.killsRun += 1;
        player.coins += coins;
        let extra = `+${xp} XP · +${coins} stardust`;
        if (enemy.dropsShard) {
            player.shards += 1;
            const need = currentLevel().shardsNeeded;
            extra += ` · +1 SHARD (${player.shards}/${need})`;
        }
        gainXp(xp);
        return extra;
    }

    function playerAttack() {
        if (!battle || !battle.playerTurn) return;
        // seasoned heroes hit harder: +1 damage from Lv.3, 25% crit
        const crit = Math.random() < 0.25;
        const dmg = 1 + (player.playerLevel >= 3 ? 1 : 0) + (crit ? 1 : 0);
        battle.enemy.hp = Math.max(0, (battle.enemy.hp ?? 1) - dmg);
        battle.log = [`You bonk for ${dmg}!`, ...battle.log].slice(0, 4);
        battle.anim = 0.25;
        if (canvas) {
            spawnFx(
                screenFx,
                canvas.width / 2,
                canvas.height * 0.28,
                crit ? ['#ffcc00', '#ffffff', '#ffe66d'] : ['#ffffff', '#ffcc00'],
                crit ? 15 : 9,
                { speed: crit ? 200 : 135, life: 0.45, size: crit ? 6 : 4, grav: 260 }
            );
        }
        battle.playerTurn = false;
        notify();

        if ((battle.enemy.hp ?? 0) <= 0) {
            setTimeout(() => {
                if (!battle) return;
                const foe = battle.enemy;
                foe.taken = true;
                burstTile(foe.x, foe.y, ['#ffffff', '#ffcc00', '#4c8dff'], 16, {
                    speed: 34,
                    life: 0.85,
                    size: 2,
                    grav: -10
                });
                const extra = rewardFor(foe);
                toast(`${foe.name ?? 'Slime'} poofs into sparkles! ${extra}`);
                battle = null;
                mode = 'play';
                persist();
                notify();
            }, 450);
            return;
        }

        setTimeout(enemyAttack, 480);
    }

    function usePotionInBattle() {
        if (!battle || !battle.playerTurn) return;
        if (player.potions <= 0) {
            battle.log = ['No potions left!', ...battle.log].slice(0, 4);
            notify();
            return;
        }
        player.potions -= 1;
        const heal = SHOP.potionHeal;
        player.hp = Math.min(player.maxHp, player.hp + heal);
        battle.log = [`Potion heals ${heal} HP!`, ...battle.log].slice(0, 4);
        if (canvas) {
            spawnFx(screenFx, 120, canvas.height - 144, ['#2ecc71', '#7fb2ff', '#ffffff'], 11, {
                speed: 75,
                life: 0.75,
                size: 4,
                grav: -95
            });
        }
        battle.playerTurn = false;
        notify();
        setTimeout(enemyAttack, 480);
    }

    function enemyAttack() {
        if (!battle || mode !== 'battle') return;
        const foe = battle.enemy;
        const isBoss = foe.kind === 'boss';
        bossTurns += 1;
        let dmg;
        if (isBoss && bossTurns % 3 === 0) {
            dmg = roll(2, 3);
            battle.log = [`${foe.name} UNMAKES you for ${dmg}!`, ...battle.log].slice(0, 4);
        } else {
            dmg = roll(foe.atkMin ?? 1, foe.atkMax ?? 1);
            battle.log = [`${foe.name ?? 'Slime'} squishes you for ${dmg}!`, ...battle.log].slice(0, 4);
        }
        player.hp = Math.max(0, player.hp - dmg);
        battle.anim = 0.25;
        hurtFlash = 0.3;
        flash = 0.2;
        if (canvas) {
            spawnFx(screenFx, 120, canvas.height - 144, ['#e63946', '#ffffff', '#ff8fa3'], 10, {
                speed: 130,
                life: 0.45,
                size: 4,
                grav: 220
            });
        }
        notify();

        if (player.hp <= 0) {
            setTimeout(() => {
                battle = null;
                mode = 'gameover';
                persist();
                notify();
            }, 500);
            return;
        }

        battle.playerTurn = true;
        notify();
    }

    function tryFlee() {
        if (!battle || !battle.playerTurn) return;
        const chance = battle.enemy.flee ?? 0.5;
        if (chance <= 0) {
            battle.log = ['No escape! The Null King seals the exits!', ...battle.log].slice(0, 4);
            notify();
            return;
        }
        if (Math.random() < chance) {
            toast('You scoot away safely!');
            battle = null;
            mode = 'play';
            const back = {
                up: { x: 0, y: 1 },
                down: { x: 0, y: -1 },
                left: { x: 1, y: 0 },
                right: { x: -1, y: 0 }
            }[player.dir];
            const side = back.x !== 0 ? { x: 0, y: 1 } : { x: 1, y: 0 };
            const candidates = [
                { x: player.x + back.x, y: player.y + back.y },
                { x: player.x + back.x + side.x, y: player.y + back.y + side.y },
                { x: player.x + back.x - side.x, y: player.y + back.y - side.y },
                { x: player.x + side.x, y: player.y + side.y },
                { x: player.x - side.x, y: player.y - side.y },
                { x: player.x + back.x * 2, y: player.y + back.y * 2 }
            ];
            const safe = candidates.find(
                (c) => c.x >= 0 && c.y >= 0 && c.x < MAP_W && c.y < MAP_H && !isBlocked(c.x, c.y) && tileAt(c.x, c.y) !== T.LAVA
            );
            if (safe) {
                player.x = safe.x;
                player.y = safe.y;
                snapRenderToPlayer();
                burstTile(player.x, player.y, ['#ffffff', '#7fb2ff'], 8, {
                    speed: 22,
                    life: 0.5,
                    size: 1.8,
                    grav: -6
                });
            }
            notify();
        } else {
            battle.log = ['Flee failed!', ...battle.log].slice(0, 4);
            battle.playerTurn = false;
            notify();
            setTimeout(enemyAttack, 480);
        }
    }

    // ——— Input ———
    function onKeyDown(e) {
        const k = e.key.toLowerCase();
        if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'w', 'a', 's', 'd'].includes(k)) {
            e.preventDefault();
        }
        keys.add(k);
        if (!held.has(k)) {
            held.add(k);
            handlePress(k);
        }
    }

    function onKeyUp(e) {
        const k = e.key.toLowerCase();
        keys.delete(k);
        held.delete(k);
    }

    function handlePress(k) {
        if (k === 'enter' || k === ' ' || k === 'e' || k === 'z') {
            if (mode === 'battle') return; // use buttons
            interact();
            return;
        }
        if (mode === 'battle') {
            if (k === '1' || k === 'a') playerAttack();
            if (k === '2' || k === 'p') usePotionInBattle();
            if (k === '3' || k === 'f') tryFlee();
            return;
        }
        if (mode === 'shop') {
            if (k === '1' || k === 'p') buyPotion();
            if (k === '2' || k === 'h') buyHeart();
            return;
        }
        if (mode !== 'play') {
            if (k === 'enter' || k === ' ') interact();
        }
    }

    function processHeldMovement(dt) {
        if (mode !== 'play') return;
        let dx = 0;
        let dy = 0;
        if (keys.has('arrowleft') || keys.has('a')) dx -= 1;
        if (keys.has('arrowright') || keys.has('d')) dx += 1;
        if (keys.has('arrowup') || keys.has('w')) dy -= 1;
        if (keys.has('arrowdown') || keys.has('s')) dy += 1;
        if (dx !== 0 && dy !== 0) {
            dy = 0;
        }
        if (dx !== 0 || dy !== 0) tryMove(dx, dy);
    }

    /** @param {'up'|'down'|'left'|'right'} dir */
    function pressDir(dir) {
        if (dir === 'up') tryMove(0, -1);
        if (dir === 'down') tryMove(0, 1);
        if (dir === 'left') tryMove(-1, 0);
        if (dir === 'right') tryMove(1, 0);
    }

    // ——— Drawing ———
    function draw() {
        if (!ctx || !canvas) return;
        const w = canvas.width;
        const h = canvas.height;
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, w, h);

        const viewW = MAP_W * TILE;
        const viewH = MAP_H * TILE;
        ctx.save();
        ctx.scale(SCALE, SCALE);

        ctx.fillStyle = '#05070d';
        ctx.fillRect(0, 0, viewW, viewH);

        for (let y = 0; y < MAP_H; y++) {
            for (let x = 0; x < MAP_W; x++) {
                drawTile(x, y, tileAt(x, y));
            }
        }

        drawFacingIndicator();

        const drawList = [
            ...entities.filter((e) => !e.taken || e.kind === 'chest'),
            { kind: 'player', x: Math.round(renderX), y: Math.round(renderY) }
        ];
        drawList.sort((a, b) => a.y - b.y || a.x - b.x);
        for (const e of drawList) {
            if (e.kind === 'player') drawPlayer(renderX, renderY);
            else drawEntity(/** @type {(typeof entities)[0]} */ (e));
        }

        drawFxList(particles);

        if (flash > 0) {
            ctx.fillStyle = `rgba(255,255,255,${Math.min(0.45, flash)})`;
            ctx.fillRect(0, 0, viewW, viewH);
        }
        if (hurtFlash > 0) {
            ctx.fillStyle = `rgba(230,57,70,${Math.min(0.35, hurtFlash)})`;
            ctx.fillRect(0, 0, viewW, viewH);
        }

        ctx.restore();

        drawHudOverlay();
        if (levelBannerTimer > 0 && (mode === 'play' || mode === 'dialogue')) drawLevelBanner();
        if (mode === 'title') drawTitle();
        if (mode === 'dialogue') drawDialogue();
        if (mode === 'shop') drawShop();
        if (mode === 'battle') drawBattle();
        if (mode === 'levelcomplete') drawLevelComplete();
        if (mode === 'win') drawEnd(true);
        if (mode === 'gameover') drawEnd(false);
    }

    /** Corner brackets on the faced tile, gold when it can be interacted with. */
    function drawFacingIndicator() {
        if (!ctx || mode !== 'play') return;
        const { x, y } = facingCell();
        if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return;
        const target = entityAt(x, y);
        const active = !!target || tileAt(x, y) === T.PORTAL;
        const pulse = reducedMotion ? 0.85 : 0.6 + 0.3 * Math.sin(anim * 6);
        const px = x * TILE;
        const py = y * TILE;
        ctx.fillStyle = active ? `rgba(255,204,0,${pulse})` : `rgba(127,178,255,${pulse * 0.75})`;
        const arm = 4;
        // four corners
        ctx.fillRect(px, py, arm, 1);
        ctx.fillRect(px, py, 1, arm);
        ctx.fillRect(px + TILE - arm, py, arm, 1);
        ctx.fillRect(px + TILE - 1, py, 1, arm);
        ctx.fillRect(px, py + TILE - 1, arm, 1);
        ctx.fillRect(px, py + TILE - arm, 1, arm);
        ctx.fillRect(px + TILE - arm, py + TILE - 1, arm, 1);
        ctx.fillRect(px + TILE - 1, py + TILE - arm, 1, arm);
        if (target && (target.kind === 'npc' || target.kind === 'shop' || target.kind === 'chest')) {
            const bobPx = reducedMotion ? 0 : Math.floor(anim * 3) % 2;
            ctx.fillStyle = '#ffcc00';
            ctx.fillRect(px + 7, py - 3 + bobPx, 2, 2);
            ctx.fillRect(px + 8, py - 4 + bobPx, 1, 1);
        }
    }

    function drawTile(tx, ty, type) {
        if (!ctx) return;
        const x = tx * TILE;
        const y = ty * TILE;
        const checker = (tx + ty) % 2 === 0;

        if (
            type === T.GRASS ||
            type === T.FLOWER ||
            type === T.PATH ||
            type === T.PORTAL ||
            type === T.FLOOR ||
            type === T.LAVA
        ) {
            ctx.fillStyle = checker ? COLORS.grassA : COLORS.grassB;
            ctx.fillRect(x, y, TILE, TILE);
            if (type === T.GRASS && (tx * 5 + ty * 11) % 3 === 0) {
                ctx.fillStyle = COLORS.treeLeafLite;
                ctx.fillRect(x + 3 + ((tx + ty) % 7), y + 4 + ((tx * 2) % 8), 1, 2);
            }
        }

        if (type === T.PATH) {
            // connected paths merge into one road instead of separate crates
            const joinsPath = (/** @type {number} */ nx, /** @type {number} */ ny) => {
                const t = tileAt(nx, ny);
                return t === T.PATH || t === T.PORTAL;
            };
            const left = joinsPath(tx - 1, ty);
            const right = joinsPath(tx + 1, ty);
            const up = joinsPath(tx, ty - 1);
            const down = joinsPath(tx, ty + 1);
            const x0 = x + (left ? 0 : 1);
            const x1 = x + TILE - (right ? 0 : 1);
            const y0 = y + (up ? 0 : 1);
            const y1 = y + TILE - (down ? 0 : 1);
            ctx.fillStyle = COLORS.path;
            ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
            ctx.fillStyle = 'rgba(255,255,255,0.16)';
            ctx.fillRect(x + 3, y + 3, 2, 1);
            ctx.fillStyle = COLORS.pathEdge;
            ctx.fillRect(x + 10, y + 11, 2, 1);
            if (!down) {
            ctx.fillStyle = COLORS.pathEdge;
                ctx.fillRect(x0, y + TILE - 2, x1 - x0, 1);
            }
        }

        if (type === T.FLOWER) {
            ctx.fillStyle = COLORS.flower;
            ctx.fillRect(x + 5, y + 5, 2, 2);
            ctx.fillRect(x + 9, y + 7, 2, 2);
            ctx.fillRect(x + 6, y + 10, 2, 2);
            ctx.fillStyle = COLORS.flowerCenter;
            ctx.fillRect(x + 6, y + 6, 1, 1);
        }

        if (type === T.WATER) {
            ctx.fillStyle = COLORS.waterB;
            ctx.fillRect(x, y, TILE, TILE);
            ctx.fillStyle = COLORS.waterA;
            if (tileAt(tx, ty - 1) !== T.WATER) ctx.fillRect(x, y, TILE, 1);
            if (tileAt(tx, ty + 1) !== T.WATER) ctx.fillRect(x, y + TILE - 1, TILE, 1);
            if (tileAt(tx - 1, ty) !== T.WATER) ctx.fillRect(x, y, 1, TILE);
            if (tileAt(tx + 1, ty) !== T.WATER) ctx.fillRect(x + TILE - 1, y, 1, TILE);
            const phase = Math.floor(anim * 2 + tx * 0.9 + ty * 1.7) % 4;
            ctx.fillStyle = 'rgba(255,255,255,0.28)';
            if ((tx + ty) % 2 === 0) ctx.fillRect(x + 2 + phase * 2, y + 4 + (phase % 2) * 6, 4, 1);
            if ((tx * 3 + ty) % 3 === 0) ctx.fillRect(x + 8 - phase, y + 11, 3, 1);
        }

        if (type === T.LAVA) {
            ctx.fillStyle = COLORS.lavaB;
            ctx.fillRect(x, y, TILE, TILE);
            const spots = [
                [2, 2],
                [9, 3],
                [4, 9],
                [10, 11]
            ];
            const slot = (tx * 3 + ty * 5) % 4;
            const [bx, by] = spots[slot];
            const [cx2, cy2] = spots[(slot + 2) % 4];
            const phase = Math.floor(anim * 2 + tx + ty) % 3;
            ctx.fillStyle = COLORS.lavaCrust;
            ctx.fillRect(x + bx, y + by, 3, 2);
            ctx.fillStyle = '#3d060f';
            ctx.fillRect(x + cx2, y + cy2, 2, 1);
            if (phase === slot % 3) {
                ctx.fillStyle = COLORS.lavaA;
                ctx.fillRect(x + bx, y + by - 1, 3, 2);
            }
            ctx.fillStyle = 'rgba(255,255,255,0.4)';
            ctx.fillRect(x + bx + 1, y + by, 1, 1);
        }

        if (type === T.TREE) {
            ctx.fillStyle = checker ? COLORS.grassA : COLORS.grassB;
            ctx.fillRect(x, y, TILE, TILE);
            ctx.fillStyle = COLORS.treeTrunk;
            ctx.fillRect(x + 7, y + 11, 3, 4);
            ctx.fillStyle = COLORS.treeLeaf;
            ctx.fillRect(x + 5, y + 1, 6, 2);
            ctx.fillRect(x + 3, y + 3, 10, 3);
            ctx.fillRect(x + 2, y + 6, 12, 4);
            ctx.fillRect(x + 3, y + 10, 10, 2);
            ctx.fillStyle = COLORS.treeLeafLite;
            ctx.fillRect(x + 4, y + 4, 3, 2);
            ctx.fillRect(x + 9, y + 7, 3, 1);
            ctx.fillStyle = '#10281e';
            ctx.fillRect(x + 11, y + 9, 2, 1);
        }

        if (type === T.ROCK) {
            ctx.fillStyle = checker ? COLORS.grassA : COLORS.grassB;
            ctx.fillRect(x, y, TILE, TILE);
            ctx.fillStyle = COLORS.rock;
            ctx.fillRect(x + 4, y + 6, 8, 2);
            ctx.fillRect(x + 3, y + 8, 10, 4);
            ctx.fillRect(x + 4, y + 12, 8, 2);
            ctx.fillStyle = COLORS.rockLite;
            ctx.fillRect(x + 5, y + 7, 4, 1);
            ctx.fillRect(x + 4, y + 9, 2, 1);
            ctx.fillStyle = '#343a40';
            ctx.fillRect(x + 9, y + 10, 2, 1);
            ctx.fillRect(x + 10, y + 11, 1, 1);
        }

        if (type === T.BUSH) {
            ctx.fillStyle = checker ? COLORS.grassA : COLORS.grassB;
            ctx.fillRect(x, y, TILE, TILE);
            ctx.fillStyle = COLORS.bush;
            ctx.fillRect(x + 4, y + 5, 4, 3);
            ctx.fillRect(x + 9, y + 4, 4, 3);
            ctx.fillRect(x + 3, y + 7, 10, 5);
            ctx.fillRect(x + 4, y + 12, 8, 2);
            ctx.fillStyle = '#95d5b2';
            ctx.fillRect(x + 5, y + 6, 2, 1);
            ctx.fillRect(x + 10, y + 5, 2, 1);
            ctx.fillRect(x + 7, y + 9, 2, 1);
            ctx.fillStyle = COLORS.flower;
            ctx.fillRect(x + 11, y + 8, 1, 1);
        }

        if (type === T.PORTAL) {
            const pulse = 0.5 + 0.5 * Math.sin(anim * 4);
            const joinsBase = (/** @type {number} */ nx, /** @type {number} */ ny) => {
                const t = tileAt(nx, ny);
                return t === T.PATH || t === T.PORTAL || t === T.FLOOR;
            };
            const bx0 = x + (joinsBase(tx - 1, ty) ? 0 : 1);
            const bx1 = x + TILE - (joinsBase(tx + 1, ty) ? 0 : 1);
            const by0 = y + (joinsBase(tx, ty - 1) ? 0 : 1);
            const by1 = y + TILE - (joinsBase(tx, ty + 1) ? 0 : 1);
            ctx.fillStyle = COLORS.path;
            ctx.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
            ctx.fillStyle = '#0a2a6b';
            ctx.fillRect(x + 2, y + 2, 12, 12);
            ctx.fillStyle = COLORS.portal;
            ctx.fillRect(x + 3, y + 3, 10, 10);
            ctx.fillStyle = COLORS.portalCore;
            ctx.fillRect(x + 5, y + 5, 6, 6);
            ctx.fillStyle = `rgba(255,255,255,${0.25 + pulse * 0.35})`;
            ctx.fillRect(x + 7, y + 7, 2, 2);
            const ready = player.shards >= currentLevel().shardsNeeded;
            ctx.fillStyle = ready ? '#ffcc00' : COLORS.portalCore;
            for (let i = 0; i < 4; i++) {
                const angle = anim * 3 + (i * Math.PI) / 2;
                const ox = Math.round(Math.cos(angle) * 10);
                const oy = Math.round(Math.sin(angle) * 7);
                const s = ready ? 2 : 1;
                ctx.fillRect(x + 8 + ox - Math.floor(s / 2), y + 8 + oy - Math.floor(s / 2), s, s);
            }
        }

        if (type === T.FLOOR) {
            // connected floor merges into rooms with an outline only on open edges
            const joinsFloor = (/** @type {number} */ nx, /** @type {number} */ ny) => {
                const t = tileAt(nx, ny);
                return t === T.FLOOR || t === T.PORTAL;
            };
            ctx.fillStyle = checker ? '#0a2a6b' : '#08235a';
            ctx.fillRect(x, y, TILE, TILE);
            ctx.fillStyle = COLORS.floor;
            if (!joinsFloor(tx, ty - 1)) ctx.fillRect(x, y, TILE, 1);
            if (!joinsFloor(tx, ty + 1)) ctx.fillRect(x, y + TILE - 1, TILE, 1);
            if (!joinsFloor(tx - 1, ty)) ctx.fillRect(x, y, 1, TILE);
            if (!joinsFloor(tx + 1, ty)) ctx.fillRect(x + TILE - 1, y, 1, TILE);
            if (checker) {
                ctx.fillStyle = COLORS.floor;
                ctx.fillRect(x + 2, y + 2, 1, 1);
            } else {
                ctx.fillStyle = 'rgba(255,255,255,0.08)';
                ctx.fillRect(x + 12, y + 12, 1, 1);
            }
        }
    }

    function drawShadow(px, py) {
        if (!ctx) return;
        ctx.fillStyle = COLORS.shadow;
        ctx.fillRect(px + 3, py + 13, 10, 2);
    }

    function drawPlayer(tx, ty) {
        if (!ctx) return;
        const moving = mode === 'play' && (Math.abs(player.x - renderX) > 0.03 || Math.abs(player.y - renderY) > 0.03);
        const bob = moving ? Math.floor(anim * 10) % 2 : 0;
        const px = Math.round(tx * TILE);
        const baseY = Math.round(ty * TILE);
        const py = baseY - bob;
        drawShadow(px, baseY);

        ctx.fillStyle = P.boots;
        ctx.fillRect(px + 4, py + 12, 3, 2);
        ctx.fillRect(px + 9, py + 12, 3, 2);
        ctx.fillStyle = P.pants;
        ctx.fillRect(px + 5, py + 10, 6, 3);
        ctx.fillStyle = P.shirt;
        ctx.fillRect(px + 4, py + 6, 8, 5);
        ctx.fillStyle = P.skin;
        ctx.fillRect(px + 5, py + 3, 6, 4);
        ctx.fillStyle = P.hat;
        ctx.fillRect(px + 4, py + 1, 8, 3);
        ctx.fillRect(px + 5, py + 0, 6, 2);
        ctx.fillStyle = P.hatBand;
        ctx.fillRect(px + 4, py + 3, 8, 1);
        ctx.fillStyle = P.eyes;
        if (player.dir === 'left') {
            ctx.fillRect(px + 5, py + 4, 1, 1);
        } else if (player.dir === 'right') {
            ctx.fillRect(px + 10, py + 4, 1, 1);
        } else if (player.dir === 'up') {
            ctx.fillStyle = P.hat;
            ctx.fillRect(px + 5, py + 3, 6, 4);
        } else {
            ctx.fillRect(px + 6, py + 4, 1, 1);
            ctx.fillRect(px + 9, py + 4, 1, 1);
        }
    }

    /**
     * One enemy painter shared by the world and the battle screen so each foe
     * keeps its own silhouette in both places.
     * @param {string} kind
     * @param {string} color
     * @param {number} ox
     * @param {number} oy
     * @param {number} dy
     */
    function paintEnemy(kind, color, ox, oy, dy) {
        if (!ctx) return;
        /**
         * @param {number} x
         * @param {number} y
         * @param {number} w
         * @param {number} h
         * @param {string} [c]
         */
        const rect = (x, y, w, h, c) => {
            ctx.fillStyle = c ?? color;
            ctx.fillRect(ox + x, oy + y + dy, w, h);
        };

        if (kind === 'boss') {
            rect(2, 6, 12, 8, '#7a0e1e');
            rect(4, 5, 8, 8);
            rect(5, 3, 6, 2);
            rect(3, 6, 2, 3);
            rect(11, 6, 2, 3);
            rect(2, 9, 2, 4, '#b51f30');
            rect(12, 9, 2, 4, '#b51f30');
            rect(2, 13, 2, 2, '#ffcc00');
            rect(12, 13, 2, 2, '#ffcc00');
            rect(4, 0, 2, 3, '#ffcc00');
            rect(7, 0, 2, 3, '#ffcc00');
            rect(10, 0, 2, 3, '#ffcc00');
            rect(4, 2, 8, 1, '#ffcc00');
            rect(4, 2, 1, 1, '#7fb2ff');
            rect(7, 2, 1, 1, '#7fb2ff');
            rect(10, 2, 1, 1, '#7fb2ff');
            rect(5, 7, 2, 2, '#ffffff');
            rect(9, 7, 2, 2, '#ffffff');
            rect(6, 8, 1, 1, '#111111');
            rect(10, 8, 1, 1, '#111111');
            rect(6, 9, 4, 1, '#5c0a16');
            const glow = 0.55 + 0.3 * Math.sin(anim * 6);
            rect(7, 10, 2, 3, `rgba(127,178,255,${glow})`);
            rect(7, 11, 1, 1, '#ffffff');
            return;
        }

        if (kind === 'wisp') {
            rect(3, 6, 1, 3);
            rect(12, 5, 1, 3);
            rect(6, 2, 4, 3);
            rect(4, 4, 8, 5);
            rect(5, 9, 6, 3);
            rect(6, 12, 4, 2);
            rect(6, 5, 4, 2, 'rgba(255,255,255,0.45)');
            rect(5, 6, 2, 2, '#ffffff');
            rect(9, 6, 2, 2, '#ffffff');
            rect(6, 7, 1, 1, '#111111');
            rect(10, 7, 1, 1, '#111111');
            rect(7, 9, 2, 1, '#0b3d5c');
            rect(6, 14, 4, 1, 'rgba(76,201,240,0.45)');
            return;
        }

        if (kind === 'golem') {
            const dark = '#5b4128';
            rect(5, 12, 2, 2, dark);
            rect(9, 12, 2, 2, dark);
            rect(4, 14, 3, 1, dark);
            rect(9, 14, 3, 1, dark);
            rect(1, 7, 2, 5);
            rect(13, 7, 2, 5);
            rect(1, 12, 2, 3, dark);
            rect(13, 12, 2, 3, dark);
            rect(1, 8, 1, 2, COLORS.rockLite);
            rect(14, 8, 1, 2, COLORS.rockLite);
            rect(4, 7, 8, 5);
            rect(6, 6, 4, 1, dark);
            rect(5, 2, 6, 4);
            rect(5, 2, 6, 1, COLORS.rockLite);
            rect(6, 3, 1, 2, '#e63946');
            rect(9, 3, 1, 2, '#e63946');
            rect(6, 3, 1, 1, '#ffa0ae');
            rect(9, 3, 1, 1, '#ffa0ae');
            rect(7, 5, 2, 1, dark);
            rect(6, 8, 1, 2, dark);
            rect(10, 9, 2, 1, dark);
            rect(5, 7, 2, 1, COLORS.rockLite);
            rect(9, 2, 2, 1, '#52b788');
            return;
        }

        // slime
        rect(3, 6, 10, 8);
        rect(4, 5, 8, 2);
        rect(5, 8, 2, 2, '#ffffff');
        rect(9, 8, 2, 2, '#ffffff');
        rect(6, 9, 1, 1, '#111111');
        rect(10, 9, 1, 1, '#111111');
        rect(7, 11, 2, 1, 'rgba(17,17,17,0.55)');
        rect(4, 7, 3, 1, 'rgba(255,255,255,0.35)');
    }

    /** @param {(typeof entities)[0]} e */
    function drawEntity(e) {
        if (!ctx) return;
        const px = e.x * TILE;
        const py = e.y * TILE;
        const bob = Math.floor(anim * 4 + e.x) % 2;

        if (e.kind === 'shard') {
            drawShadow(px, py);
            const glow = 0.5 + 0.5 * Math.sin(anim * 5 + e.x);
            ctx.fillStyle = '#4c8dff';
            ctx.fillRect(px + 6, py + 4 - bob, 4, 8);
            ctx.fillStyle = '#7fb2ff';
            ctx.fillRect(px + 7, py + 5 - bob, 2, 6);
            ctx.fillStyle = `rgba(255,255,255,${0.4 + glow * 0.4})`;
            ctx.fillRect(px + 7, py + 6 - bob, 2, 2);
            return;
        }

        if (e.kind === 'coin') {
            drawShadow(px, py);
            const spin = Math.floor(anim * 6 + e.y) % 2;
            ctx.fillStyle = '#ffcc00';
            ctx.fillRect(px + (spin ? 7 : 5), py + 6 - bob, spin ? 2 : 6, 4);
            ctx.fillStyle = '#fff3b0';
            ctx.fillRect(px + (spin ? 7 : 6), py + 7 - bob, spin ? 2 : 2, 2);
            return;
        }

        if (e.kind === 'heart') {
            drawShadow(px, py);
            ctx.fillStyle = '#e63946';
            ctx.fillRect(px + 4, py + 6 - bob, 3, 3);
            ctx.fillRect(px + 9, py + 6 - bob, 3, 3);
            ctx.fillRect(px + 4, py + 8 - bob, 8, 4);
            ctx.fillRect(px + 6, py + 12 - bob, 4, 1);
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.fillRect(px + 5, py + 7 - bob, 1, 1);
            return;
        }

        if (e.kind === 'key') {
            drawShadow(px, py);
            ctx.fillStyle = '#ffcc00';
            ctx.fillRect(px + 5, py + 5 - bob, 4, 1);
            ctx.fillRect(px + 5, py + 8 - bob, 4, 1);
            ctx.fillRect(px + 5, py + 6 - bob, 1, 2);
            ctx.fillRect(px + 8, py + 6 - bob, 1, 2);
            ctx.fillRect(px + 9, py + 9 - bob, 1, 5);
            ctx.fillRect(px + 10, py + 11 - bob, 2, 1);
            ctx.fillRect(px + 10, py + 13 - bob, 2, 1);
            ctx.fillStyle = '#fff3b0';
            ctx.fillRect(px + 6, py + 5 - bob, 1, 1);
            return;
        }

        if (e.kind === 'chest') {
            drawShadow(px, py);
            const body = e.locked ? '#8a6d3b' : '#b08968';
            const lid = e.locked ? '#c9a227' : '#ddb892';
            if (e.taken) {
                // opened chests stay in the world with the lid thrown up
                ctx.fillStyle = lid;
                ctx.fillRect(px + 3, py + 2, 10, 3);
                ctx.fillStyle = '#241407';
                ctx.fillRect(px + 4, py + 7, 8, 2);
                ctx.fillStyle = body;
                ctx.fillRect(px + 3, py + 9, 10, 5);
                ctx.fillStyle = '#ffd60a';
                ctx.fillRect(px + 7, py + 6, 2, 2);
                ctx.fillStyle = 'rgba(0,0,0,0.25)';
                ctx.fillRect(px + 5, py + 9, 1, 5);
                ctx.fillRect(px + 10, py + 9, 1, 5);
                return;
            }
            ctx.fillStyle = body;
            ctx.fillRect(px + 3, py + 7, 10, 7);
            ctx.fillStyle = lid;
            ctx.fillRect(px + 3, py + 5, 10, 3);
            ctx.fillStyle = '#ffd60a';
            ctx.fillRect(px + 7, py + 8, 2, 3);
            if (e.locked) {
                ctx.fillStyle = '#111';
                ctx.fillRect(px + 7, py + 9, 2, 2);
            }
            return;
        }

        if (isEnemy(e)) {
            drawShadow(px, py);
            const jiggle = Math.floor(anim * 5 + e.y) % 2;
            const tune = ENEMIES[/** @type {keyof typeof ENEMIES} */ (e.enemyKind ?? 'slime')];
            paintEnemy(e.kind, tune?.color ?? '#ffcc00', px, py, jiggle);
            return;
        }

        if (e.kind === 'npc' || e.kind === 'shop') {
            drawShadow(px, py);
            if (e.name === 'Owlbit') {
                ctx.fillStyle = '#d4a373';
                ctx.fillRect(px + 4, py + 5 + bob, 8, 9);
                ctx.fillStyle = '#faedcd';
                ctx.fillRect(px + 5, py + 7 + bob, 6, 5);
                ctx.fillStyle = '#fff';
                ctx.fillRect(px + 5, py + 5 + bob, 3, 3);
                ctx.fillRect(px + 8, py + 5 + bob, 3, 3);
                ctx.fillStyle = '#222';
                ctx.fillRect(px + 6, py + 6 + bob, 1, 1);
                ctx.fillRect(px + 9, py + 6 + bob, 1, 1);
                ctx.fillStyle = '#e85d04';
                ctx.fillRect(px + 7, py + 8 + bob, 2, 2);
                ctx.fillStyle = P.hat;
                ctx.fillRect(px + 6, py + 3 + bob, 4, 2);
            } else if (e.name === 'Marrow') {
                // hooded merchant: staff, shadowed face, gold eyes, small clasp
                ctx.fillStyle = '#8a6d3b';
                ctx.fillRect(px + 13, py + 4 + bob, 1, 10);
                ctx.fillStyle = '#4c8dff';
                ctx.fillRect(px + 12, py + 1 + bob, 3, 2);
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(px + 13, py + 1 + bob, 1, 1);
                ctx.fillStyle = '#5e548e';
                ctx.fillRect(px + 7, py + 2 + bob, 3, 2);
                ctx.fillRect(px + 5, py + 4 + bob, 6, 2);
                ctx.fillRect(px + 4, py + 6 + bob, 8, 3);
                ctx.fillRect(px + 3, py + 9 + bob, 10, 4);
                ctx.fillStyle = '#4a4370';
                ctx.fillRect(px + 4, py + 13 + bob, 8, 1);
                ctx.fillStyle = '#16121f';
                ctx.fillRect(px + 6, py + 6 + bob, 4, 3);
                ctx.fillStyle = '#ffcc00';
                ctx.fillRect(px + 6, py + 7 + bob, 1, 1);
                ctx.fillRect(px + 9, py + 7 + bob, 1, 1);
                ctx.fillRect(px + 7, py + 9 + bob, 2, 2);
                ctx.fillStyle = '#38304f';
                ctx.fillRect(px + 4, py + 11 + bob, 8, 1);
                ctx.fillStyle = '#8a6d3b';
                ctx.fillRect(px + 2, py + 10 + bob, 3, 3);
                ctx.fillStyle = '#6f4518';
                ctx.fillRect(px + 2, py + 10 + bob, 3, 1);
                ctx.fillStyle = P.skin;
                ctx.fillRect(px + 13, py + 8 + bob, 1, 2);
                ctx.fillStyle = '#241a12';
                ctx.fillRect(px + 5, py + 14 + bob, 2, 1);
                ctx.fillRect(px + 9, py + 14 + bob, 2, 1);
            } else if (e.name === 'Sage Root') {
                // tree elder: leafy canopy, tan face, tapered beard, branch arms, root feet
                ctx.fillStyle = '#7a4a21';
                ctx.fillRect(px + 5, py + 8 + bob, 6, 5);
                ctx.fillRect(px + 2, py + 8 + bob, 3, 1);
                ctx.fillRect(px + 11, py + 8 + bob, 3, 1);
                ctx.fillStyle = '#6f4518';
                ctx.fillRect(px + 3, py + 13 + bob, 4, 2);
                ctx.fillRect(px + 9, py + 13 + bob, 4, 2);
                ctx.fillRect(px + 7, py + 13 + bob, 2, 1);
                ctx.fillStyle = '#2d6a4f';
                ctx.fillRect(px + 1, py + 7 + bob, 2, 2);
                ctx.fillRect(px + 13, py + 7 + bob, 2, 2);
                ctx.fillStyle = '#1b4332';
                ctx.fillRect(px + 3, py + 2 + bob, 10, 3);
                ctx.fillRect(px + 2, py + 5 + bob, 12, 1);
                ctx.fillStyle = '#2d6a4f';
                ctx.fillRect(px + 4, py + 3 + bob, 3, 1);
                ctx.fillRect(px + 10, py + 4 + bob, 2, 1);
                ctx.fillStyle = '#95d5b2';
                ctx.fillRect(px + 7, py + 0 + bob, 1, 1);
                ctx.fillRect(px + 6, py + 1 + bob, 2, 1);
                ctx.fillRect(px + 8, py + 1 + bob, 2, 1);
                ctx.fillStyle = '#d4a373';
                ctx.fillRect(px + 6, py + 5 + bob, 4, 3);
                ctx.fillRect(px + 11, py + 3 + bob, 1, 1);
                ctx.fillStyle = '#222222';
                ctx.fillRect(px + 6, py + 6 + bob, 1, 1);
                ctx.fillRect(px + 9, py + 6 + bob, 1, 1);
                ctx.fillStyle = '#faedcd';
                ctx.fillRect(px + 6, py + 8 + bob, 4, 2);
                ctx.fillRect(px + 7, py + 10 + bob, 2, 3);
                ctx.fillStyle = '#4a2c12';
                ctx.fillRect(px + 5, py + 9 + bob, 1, 3);
                ctx.fillRect(px + 10, py + 10 + bob, 1, 2);
            } else {
                // fox
                ctx.fillStyle = '#f4a261';
                ctx.fillRect(px + 4, py + 6 + bob, 8, 7);
                ctx.fillStyle = '#e76f51';
                ctx.fillRect(px + 12, py + 8 + bob, 2, 5);
                ctx.fillStyle = '#fff';
                ctx.fillRect(px + 5, py + 9 + bob, 4, 3);
                ctx.fillStyle = '#222';
                ctx.fillRect(px + 6, py + 7 + bob, 1, 1);
                ctx.fillRect(px + 9, py + 7 + bob, 1, 1);
                ctx.fillStyle = '#f4a261';
                ctx.fillRect(px + 4, py + 4 + bob, 2, 3);
                ctx.fillRect(px + 10, py + 4 + bob, 2, 3);
            }
        }
    }

    function drawHudOverlay() {
        if (!ctx || !canvas || mode === 'title') return;
        if (message && messageTimer > 0) {
            ctx.fillStyle = 'rgba(5,7,13,0.82)';
            roundRect(ctx, 16, canvas.height - 52, canvas.width - 32, 36, 8);
            ctx.fill();
            ctx.fillStyle = '#f4f1e9';
            ctx.textAlign = 'center';
            let toastSize = 14;
            ctx.font = `600 ${toastSize}px Roboto, system-ui, sans-serif`;
            while (toastSize > 9 && ctx.measureText(message).width > canvas.width - 56) {
                toastSize -= 1;
                ctx.font = `600 ${toastSize}px Roboto, system-ui, sans-serif`;
            }
            ctx.fillText(message, canvas.width / 2, canvas.height - 28);
        }
    }

    function drawLevelBanner() {
        if (!ctx || !canvas) return;
        const lv = currentLevel();
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(5,7,13,0.72)';
        roundRect(ctx, canvas.width / 2 - 260, 26, 520, 64, 10);
        ctx.fill();
        ctx.fillStyle = '#4c8dff';
        ctx.font = '700 20px Roboto, system-ui, sans-serif';
        ctx.fillText(lv.name, canvas.width / 2, 54);
        ctx.fillStyle = 'rgba(244,241,233,0.85)';
        ctx.font = '13px Roboto, system-ui, sans-serif';
        ctx.fillText(lv.hint, canvas.width / 2, 74);
    }

    function drawTitle() {
        if (!ctx || !canvas) return;
        ctx.fillStyle = 'rgba(4,6,10,0.72)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const pulse = 0.85 + 0.15 * Math.sin(anim * 3);
        ctx.textAlign = 'center';
        ctx.fillStyle = `rgba(76,141,255,${pulse})`;
        ctx.font = '700 36px Roboto, system-ui, sans-serif';
        ctx.fillText('NEON GROVE', canvas.width / 2, canvas.height * 0.24);

        ctx.fillStyle = '#ffcc00';
        ctx.font = '600 16px Roboto, system-ui, sans-serif';
        ctx.fillText('A tiny pixel RPG · 3 levels', canvas.width / 2, canvas.height * 0.24 + 28);

        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.font = '14px Roboto, system-ui, sans-serif';
        ctx.fillText('Collect shards · beat the Null King · your save persists', canvas.width / 2, canvas.height * 0.4);
        LEVELS.forEach((lv, i) => {
            const locked = i > unlocked;
            ctx.fillStyle = locked ? 'rgba(255,255,255,0.35)' : i === 0 ? '#00bbf9' : 'rgba(255,255,255,0.75)';
            ctx.font = '13px Roboto, system-ui, sans-serif';
            ctx.fillText(
                `${locked ? '🔒' : '◆'} ${lv.name}: ${lv.subtitle}`,
                canvas.width / 2,
                canvas.height * 0.4 + 24 + i * 20
            );
        });
        if (hasSave) {
            ctx.fillStyle = 'rgba(255,204,0,0.9)';
            ctx.font = '13px Roboto, system-ui, sans-serif';
            ctx.fillText(`💾 ${saveLabel}`, canvas.width / 2, canvas.height * 0.4 + 24 + LEVELS.length * 20 + 6);
        }

        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.font = '13px Roboto, system-ui, sans-serif';
        ctx.fillText('Move: WASD / Arrows · Action: Space / E', canvas.width / 2, canvas.height * 0.72);

        const blink = Math.sin(anim * 4) > 0;
        if (blink) {
            ctx.fillStyle = '#00bbf9';
            ctx.font = '600 15px Roboto, system-ui, sans-serif';
            ctx.fillText(
                hasSave ? 'Press Space for a new run, or Continue below' : 'Press Space or tap Start to begin',
                canvas.width / 2,
                canvas.height * 0.8
            );
        }

        ctx.save();
        ctx.translate(canvas.width / 2 - 24, canvas.height * 0.84);
        ctx.scale(3, 3);
        drawPlayerSprite(0, 0);
        ctx.restore();
    }

    function drawPlayerSprite(px, py) {
        if (!ctx) return;
        ctx.fillStyle = P.boots;
        ctx.fillRect(px + 4, py + 12, 3, 2);
        ctx.fillRect(px + 9, py + 12, 3, 2);
        ctx.fillStyle = P.pants;
        ctx.fillRect(px + 5, py + 10, 6, 3);
        ctx.fillStyle = P.shirt;
        ctx.fillRect(px + 4, py + 6, 8, 5);
        ctx.fillStyle = P.skin;
        ctx.fillRect(px + 5, py + 3, 6, 4);
        ctx.fillStyle = P.hat;
        ctx.fillRect(px + 4, py + 1, 8, 3);
        ctx.fillRect(px + 5, py + 0, 6, 2);
        ctx.fillStyle = P.hatBand;
        ctx.fillRect(px + 4, py + 3, 8, 1);
        ctx.fillStyle = P.eyes;
        ctx.fillRect(px + 6, py + 4, 1, 1);
        ctx.fillRect(px + 9, py + 4, 1, 1);
    }

    function drawDialogue() {
        if (!ctx || !canvas || !dialogue) return;
        const boxY = canvas.height - 120;
        ctx.fillStyle = 'rgba(5,7,13,0.92)';
        roundRect(ctx, 18, boxY, canvas.width - 36, 100, 12);
        ctx.fill();
        ctx.strokeStyle = 'rgba(76,141,255,0.55)';
        ctx.lineWidth = 2;
        roundRect(ctx, 18, boxY, canvas.width - 36, 100, 12);
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#4c8dff';
        ctx.font = '700 15px Roboto, system-ui, sans-serif';
        ctx.fillText(dialogue.speaker, 36, boxY + 28);

        ctx.fillStyle = '#f4f1e9';
        ctx.font = '14px Roboto, system-ui, sans-serif';
        wrapText(ctx, dialogue.lines[dialogue.index], 36, boxY + 52, canvas.width - 72, 18);

        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.font = '12px Roboto, system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(shopkeeper ? 'Space / Action · open shop' : 'Space / Action · continue', canvas.width - 36, boxY + 88);
    }

    function drawShop() {
        if (!ctx || !canvas || !shopkeeper) return;
        ctx.fillStyle = 'rgba(5,7,13,0.82)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffcc00';
        ctx.font = '700 22px Roboto, system-ui, sans-serif';
        ctx.fillText(`${shopkeeper.name}'s wares`, canvas.width / 2, canvas.height * 0.3);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = '14px Roboto, system-ui, sans-serif';
        ctx.fillText(
            `Stardust: ${player.coins} · Potions: ${player.potions} · Max HP: ${player.maxHp}`,
            canvas.width / 2,
            canvas.height * 0.3 + 28
        );
        ctx.fillText(
            `1 · Glow Potion (+${SHOP.potionHeal} HP in battle), ${SHOP.potionPrice} stardust`,
            canvas.width / 2,
            canvas.height * 0.46
        );
        ctx.fillText(
            `2 · Heartfruit (+1 max HP), ${SHOP.heartPrice} stardust`,
            canvas.width / 2,
            canvas.height * 0.46 + 24
        );
        ctx.fillStyle = '#4c8dff';
        ctx.font = '600 13px Roboto, system-ui, sans-serif';
        ctx.fillText('Use the buttons below (or 1 / 2) · Space to leave', canvas.width / 2, canvas.height * 0.62);
    }

    function drawBattle() {
        if (!ctx || !canvas || !battle) return;
        ctx.fillStyle = 'rgba(5,7,13,0.78)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const shake = battle.anim > 0 ? Math.sin(battle.anim * 40) * 4 : 0;

        ctx.save();
        ctx.translate(canvas.width / 2 + shake, canvas.height * 0.28);
        const big = battle.enemy.kind === 'boss' ? 6 : 5;
        ctx.scale(big, big);
        const enemy = battle.enemy;
        const tune = ENEMIES[/** @type {keyof typeof ENEMIES} */ (enemy.enemyKind ?? 'slime')];
        const flashing = battle.anim > 0.14;
        paintEnemy(enemy.kind, flashing ? '#ffffff' : (tune?.color ?? '#ffcc00'), -8, -8, Math.round(Math.sin(anim * 4)));
        ctx.restore();
        drawFxList(screenFx);

        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff';
        ctx.font = '700 18px Roboto, system-ui, sans-serif';
        ctx.fillText(`${enemy.name ?? 'Slime'}${enemy.dropsShard ? ' 👑' : ''}`, canvas.width / 2, canvas.height * 0.42);

        drawBar(canvas.width / 2 - 80, canvas.height * 0.46, 160, 12, (enemy.hp ?? 0) / (enemy.maxHp ?? 1), '#ffcc00');
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.font = '12px Roboto, system-ui, sans-serif';
        ctx.fillText(`HP ${enemy.hp}/${enemy.maxHp}`, canvas.width / 2, canvas.height * 0.46 + 28);

        drawBar(40, canvas.height - 150, 160, 12, player.hp / player.maxHp, '#00bbf9');
        ctx.textAlign = 'left';
        ctx.fillText(`You  HP ${player.hp}/${player.maxHp}  ·  Potions ${player.potions}`, 40, canvas.height - 120);

        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.font = '13px Roboto, system-ui, sans-serif';
        battle.log.forEach((line, i) => {
            ctx.fillText(line, 40, canvas.height - 95 + i * 16);
        });

        ctx.textAlign = 'center';
        ctx.fillStyle = battle.playerTurn ? '#4c8dff' : 'rgba(255,255,255,0.45)';
        ctx.font = '600 13px Roboto, system-ui, sans-serif';
        ctx.fillText(
            battle.playerTurn ? '1 Attack · 2 Potion · 3 Flee  (or use buttons)' : '…enemy turn…',
            canvas.width / 2,
            canvas.height - 28
        );
    }

    function drawLevelComplete() {
        if (!ctx || !canvas) return;
        const lv = currentLevel();
        const next = LEVELS[levelIndex + 1];
        ctx.fillStyle = 'rgba(4,6,10,0.8)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        drawFxList(screenFx);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#4c8dff';
        ctx.font = '700 30px Roboto, system-ui, sans-serif';
        ctx.fillText(`${lv.name} clear!`, canvas.width / 2, canvas.height * 0.36);
        ctx.fillStyle = '#f4f1e9';
        ctx.font = '15px Roboto, system-ui, sans-serif';
        ctx.fillText(
            `Shards ${player.shards}/${lv.shardsNeeded} · Kills ${player.killsRun} · Steps ${player.stepsRun}`,
            canvas.width / 2,
            canvas.height * 0.46
        );
        if (next) {
            ctx.fillText(`Next: ${next.name}. ${next.hint}`, canvas.width / 2, canvas.height * 0.46 + 26);
        }
        const blink = Math.sin(anim * 4) > 0;
        if (blink) {
            ctx.fillStyle = '#00bbf9';
            ctx.font = '600 14px Roboto, system-ui, sans-serif';
            ctx.fillText('Press Space / Action for the next level', canvas.width / 2, canvas.height * 0.62);
        }
    }

    function drawEnd(won) {
        if (!ctx || !canvas) return;
        ctx.fillStyle = 'rgba(4,6,10,0.8)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        drawFxList(screenFx);
        ctx.textAlign = 'center';
        ctx.fillStyle = won ? '#4c8dff' : '#ffcc00';
        ctx.font = '700 32px Roboto, system-ui, sans-serif';
        ctx.fillText(won ? 'Grove Restored!' : 'You fainted…', canvas.width / 2, canvas.height * 0.36);
        ctx.fillStyle = '#f4f1e9';
        ctx.font = '15px Roboto, system-ui, sans-serif';
        if (won) {
            ctx.fillText('The Null King poofs. The portal sings in azure light.', canvas.width / 2, canvas.height * 0.46);
            ctx.fillText(
                `Lv.${player.playerLevel} · Steps ${player.stepsRun} · Kills ${player.killsRun} · Wins ${victories}`,
                canvas.width / 2,
                canvas.height * 0.46 + 26
            );
            if (bestSteps !== null)
                ctx.fillText(`Best adventure: ${bestSteps} steps`, canvas.width / 2, canvas.height * 0.46 + 52);
        } else {
            ctx.fillText(
                'Even heroes need a potion break. Retry from your checkpoint!',
                canvas.width / 2,
                canvas.height * 0.46
            );
            ctx.fillText(
                `${currentLevel().name} · Shards ${player.shards}/${currentLevel().shardsNeeded}`,
                canvas.width / 2,
                canvas.height * 0.46 + 26
            );
        }
        const blink = Math.sin(anim * 4) > 0;
        if (blink) {
            ctx.fillStyle = '#00bbf9';
            ctx.font = '600 14px Roboto, system-ui, sans-serif';
            ctx.fillText('Press Space / Action for title', canvas.width / 2, canvas.height * 0.64);
        }
    }

    function drawBar(x, y, w, h, ratio, color) {
        if (!ctx) return;
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        roundRect(ctx, x, y, w, h, 4);
        ctx.fill();
        ctx.fillStyle = color;
        roundRect(ctx, x, y, Math.max(0, w * Math.min(1, ratio)), h, 4);
        ctx.fill();
    }

    /**
     * @param {CanvasRenderingContext2D} c
     * @param {number} x
     * @param {number} y
     * @param {number} w
     * @param {number} h
     * @param {number} r
     */
    function roundRect(c, x, y, w, h, r) {
        const rr = Math.min(r, w / 2, h / 2);
        c.beginPath();
        c.moveTo(x + rr, y);
        c.arcTo(x + w, y, x + w, y + h, rr);
        c.arcTo(x + w, y + h, x, y + h, rr);
        c.arcTo(x, y + h, x, y, rr);
        c.arcTo(x, y, x + w, y, rr);
        c.closePath();
    }

    /**
     * @param {CanvasRenderingContext2D} c
     * @param {string} text
     * @param {number} x
     * @param {number} y
     * @param {number} maxWidth
     * @param {number} lineHeight
     */
    function wrapText(c, text, x, y, maxWidth, lineHeight) {
        const words = text.split(' ');
        let line = '';
        let yy = y;
        for (const word of words) {
            const test = line ? `${line} ${word}` : word;
            if (c.measureText(test).width > maxWidth && line) {
                c.fillText(line, x, yy);
                line = word;
                yy += lineHeight;
            } else {
                line = test;
            }
        }
        if (line) c.fillText(line, x, yy);
    }

    function tick(ts) {
        if (!running) return;
        const dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
        last = ts;
        anim += dt;
        frame += 1;
        if (moveCooldown > 0) moveCooldown -= dt;
        if (lavaCooldown > 0) lavaCooldown -= dt;
        if (flash > 0) flash -= dt;
        if (hurtFlash > 0) hurtFlash -= dt;
        if (levelBannerTimer > 0) levelBannerTimer -= dt;
        if (messageTimer > 0) {
            messageTimer -= dt;
            if (messageTimer <= 0) message = '';
        }
        if (battle && battle.anim > 0) battle.anim -= dt;

        updateFx(particles, dt);
        updateFx(screenFx, dt);
        fxTimer += dt;
        if (fxTimer > 0.16) {
            fxTimer = 0;
            ambientFx();
        }
        const chase = 7 * dt;
        renderX += Math.max(-chase, Math.min(chase, player.x - renderX));
        renderY += Math.max(-chase, Math.min(chase, player.y - renderY));
        if (Math.abs(player.x - renderX) < 0.002) renderX = player.x;
        if (Math.abs(player.y - renderY) < 0.002) renderY = player.y;

        processHeldMovement(dt);
        draw();
        raf = requestAnimationFrame(tick);
    }

    function mount(el) {
        canvas = el;
        ctx = canvas.getContext('2d');
        canvas.width = MAP_W * TILE * SCALE;
        canvas.height = MAP_H * TILE * SCALE;
        // restore meta (unlocks/victories) without leaving the title
        const s = readSave();
        if (s) {
            unlocked = Math.min(Math.max(0, s.unlocked | 0), LEVELS.length - 1);
            if (typeof s.victories === 'number') victories = s.victories;
            if (typeof s.bestSteps === 'number') bestSteps = s.bestSteps;
        }
        refreshSaveLabel();
        // fresh board behind the title screen
        levelIndex = 0;
        entities = buildEntities(0);
        const lv0 = LEVELS[0];
        player.x = lv0.spawn.x;
        player.y = lv0.spawn.y;
        snapRenderToPlayer();
        refreshPortalTiles();
        reducedMotion =
            typeof window !== 'undefined' &&
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        running = true;
        last = performance.now();
        window.addEventListener('keydown', onKeyDown, {passive: false});
        window.addEventListener('keyup', onKeyUp);
        raf = requestAnimationFrame(tick);
        notify();
    }

    function unmount() {
        running = false;
        cancelAnimationFrame(raf);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        canvas = null;
        ctx = null;
    }

    function getState() {
        const lv = LEVELS[levelIndex];
        return {
            mode,
            levelIndex,
            levelName: lv.name,
            levelHint: lv.hint,
            levelCount: LEVELS.length,
            unlocked,
            hasSave,
            saveLabel,
            victories,
            bestSteps,
            px: player.x,
            py: player.y,
            pdir: player.dir,
            hp: player.hp,
            maxHp: player.maxHp,
            potions: player.potions,
            coins: player.coins,
            keysHeld: player.keysHeld,
            shards: player.shards,
            shardsNeeded: lv.shardsNeeded,
            steps: player.stepsRun,
            kills: player.killsRun,
            playerLevel: player.playerLevel,
            xp: player.xp,
            xpNext: player.xpNext,
            message,
            battleTurn: battle?.playerTurn ?? false,
            inBattle: mode === 'battle',
            inShop: mode === 'shop',
            talkedToOwl: quest.talkedToOwl,
            shopkeeperName: shopkeeper?.name ?? '',
            potionPrice: SHOP.potionPrice,
            heartPrice: SHOP.heartPrice
        };
    }

    return {
        mount,
        unmount,
        getState,
        pressDir,
        interact,
        playerAttack,
        usePotionInBattle,
        tryFlee,
        buyPotion,
        buyHeart,
        closeShop,
        nextLevel,
        retryLevel,
        toTitle,
        saveNow: () => {
            persist();
            notify();
        },
        continueFromSave,
        eraseSave,
        startNewRun,
        start: () => {
            if (mode === 'title') resetWorld();
        },
        width: MAP_W * TILE * SCALE,
        height: MAP_H * TILE * SCALE
    };
}
