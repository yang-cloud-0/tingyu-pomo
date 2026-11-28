export interface RoutePoint {
    readonly x: number;
    readonly y: number;
}

export type RoutePhase = 'seek' | 'hold' | 'fight' | 'choose' | 'complete';
export type RelicId = 'edge' | 'shell' | 'stride' | 'tempo' | 'spring' | 'ward';

export interface RouteSave {
    index: number;
    phase: RoutePhase;
    progress: number;
    relics: RelicId[];
}

export interface RouteRecord {
    attempts: number;
    clears: number;
    bestTime: number;
    farthest: number;
}

export const RELICS: Record<RelicId, { name: string; description: string }> = {
    edge: { name: '砺锋石', description: '所有攻击伤害提高 25%' },
    shell: { name: '护身符', description: '所受伤害降低 20%' },
    stride: { name: '疾行羽', description: '常态移动速度提高 18%' },
    tempo: { name: '流转铃', description: '攻击与元素技能冷却缩短 20%' },
    spring: { name: '回春露', description: '立即回复 45 点生命，并强化此后回息' },
    ward: { name: '镇墨印', description: '封印阵眼时蓄印速度提高 35%' },
};

const ROUTE = [
    { name: '听雨碑', x: 245, y: 10, radius: 94, seconds: 2.2, task: '点亮石碑' },
    { name: '断墨桥', x: 620, y: 145, radius: 108, seconds: 0, task: '击倒鎏墨巡卫' },
    { name: '回澜阵', x: 290, y: 405, radius: 108, seconds: 9, task: '在阵眼中完成封印' },
] as const;

const REWARDS: readonly (readonly RelicId[])[] = [
    ['edge', 'shell', 'stride'],
    ['tempo', 'spring', 'ward'],
    [],
];

export function normalizeRouteRecord(record?: Partial<RouteRecord>): RouteRecord {
    const count = (value: unknown, limit: number) =>
        typeof value === 'number' && Number.isFinite(value)
            ? Math.max(0, Math.min(limit, Math.floor(value)))
            : 0;
    const attempts = count(record?.attempts, 1000000);
    return {
        attempts,
        clears: count(record?.clears, attempts),
        bestTime: count(record?.bestTime, 864000),
        farthest: count(record?.farthest, ROUTE.length),
    };
}

export function restoreRoute(data?: RouteSave): RouteSave {
    if (!data || !Number.isInteger(data.index) || data.index < 0 || data.index >= ROUTE.length) {
        return { index: 0, phase: 'seek', progress: 0, relics: [] };
    }
    const index = data.index;
    const validPhases: RoutePhase[] = ['seek', index === 1 ? 'fight' : 'hold'];
    if (index < ROUTE.length - 1) validPhases.push('choose');
    const phase = validPhases.includes(data.phase) ? data.phase : 'seek';
    const progress = phase === 'hold' && Number.isFinite(data.progress)
        ? Math.max(0, Math.min(ROUTE[index].seconds, data.progress))
        : 0;
    const relics: RelicId[] = [];
    if (Array.isArray(data.relics)) {
        for (const pool of REWARDS.slice(0, index)) {
            const chosen = data.relics.find(id => pool.includes(id));
            if (chosen) relics.push(chosen);
        }
    }
    return { index, phase, progress, relics };
}

export class TrialRoute {
    private state: RouteSave;

    constructor(save?: RouteSave) {
        this.state = restoreRoute(save);
    }

    get marker() { return ROUTE[this.state.index]; }

    get phase() { return this.state.phase; }

    get chapter() { return this.state.index + 1; }

    get cleared() {
        return this.phase === 'complete' || this.phase === 'choose' ? this.chapter : this.chapter - 1;
    }

    get waiting() { return this.phase === 'choose'; }

    get fraction() {
        return this.marker.seconds ? Math.min(1, this.state.progress / this.marker.seconds) : 0;
    }

    get relics(): readonly RelicId[] { return this.state.relics; }

    get choices() { return this.waiting ? REWARDS[this.state.index] : []; }

    has(id: RelicId) { return this.relics.includes(id); }

    snapshot(): RouteSave {
        return { ...this.state, relics: [...this.state.relics] };
    }

    select(id: string): RelicId | undefined {
        const choice = this.choices.find(relic => relic === id);
        if (!choice) return undefined;
        this.state = {
            index: this.state.index + 1,
            phase: 'seek',
            progress: 0,
            relics: [...this.state.relics, choice],
        };
        return choice;
    }

    defeatGuard() {
        if (this.phase === 'fight') this.state.phase = 'choose';
    }

    tick(dt: number, player: RoutePoint) {
        if (this.phase !== 'seek' && this.phase !== 'hold') return;
        const inRange = Math.hypot(player.x - this.marker.x, player.y - this.marker.y) <= this.marker.radius;
        if (this.phase === 'seek') {
            if (!inRange) return;
            this.state.phase = this.chapter === 2 ? 'fight' : 'hold';
        }
        if (this.phase !== 'hold') return;
        const delta = inRange ? dt * (this.chapter === 3 && this.has('ward') ? 1.35 : 1) : -dt * .75;
        this.state.progress = Math.max(0, this.state.progress + delta);
        if (this.state.progress >= this.marker.seconds) {
            this.state.phase = this.chapter === ROUTE.length ? 'complete' : 'choose';
        }
    }

    instruction(player: RoutePoint) {
        if (this.phase === 'complete') return '三段墨痕已镇封';
        if (this.waiting) return '选一件遗物再继续';
        if (this.phase === 'fight') return '优先击破金环标记的巡卫';
        const dx = this.marker.x - player.x;
        const dy = this.marker.y - player.y;
        if (Math.hypot(dx, dy) <= this.marker.radius) {
            return `${this.marker.task} ${Math.floor(this.fraction * 100)}%`;
        }
        const horizontal = Math.abs(dx) > 35 ? (dx > 0 ? '东' : '西') : '';
        const vertical = Math.abs(dy) > 35 ? (dy > 0 ? '北' : '南') : '';
        return `向${vertical}${horizontal}行 ${Math.round(Math.hypot(dx, dy))} 步 · ${this.marker.task}`;
    }
}
