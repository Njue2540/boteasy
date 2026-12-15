import React from 'react';
import { observer } from 'mobx-react-lite';
import { useVirtualHook } from '@/hooks/useVirtualHook';
import { getVirtualHookEngine } from '../../virtual-hook';
import type { THookSnapshot, THookState, TSimulationConfig } from '../../virtual-hook/types';
import './virtual-hook.scss';

type TVirtualHookPanelProps = {
    onOpenBotBuilder?: () => void;
};

const formatTime = (timestamp: number | null) =>
    timestamp ? new Date(timestamp).toLocaleTimeString([], { hour12: false }) : '—';

const StatCard = ({ label, value, tone }: { label: string; value: React.ReactNode; tone?: string }) => (
    <div className='vh-stat'>
        <span className='vh-stat__label'>{label}</span>
        <span className={`vh-stat__value${tone ? ` vh-stat__value--${tone}` : ''}`}>{value}</span>
    </div>
);

const NumberField = ({
    label,
    hint,
    value,
    min,
    max,
    step,
    onChange,
}: {
    label: string;
    hint: string;
    value: number;
    min?: number;
    max?: number;
    step?: number;
    onChange: (value: number) => void;
}) => (
    <label className='vh-field'>
        <span className='vh-field__label'>{label}</span>
        <input
            className='vh-field__input'
            type='number'
            value={value}
            min={min}
            max={max}
            step={step}
            onChange={event => onChange(Number(event.target.value))}
        />
        <span className='vh-field__hint'>{hint}</span>
    </label>
);

const state_tone: Record<THookState, string> = {
    IDLE: 'idle',
    RUNNING: 'running',
    PAUSED: 'paused',
    STOPPED: 'stopped',
    ERROR: 'error',
};

const VirtualHookPanel = observer(({ onOpenBotBuilder }: TVirtualHookPanelProps) => {
    const snapshot: THookSnapshot = useVirtualHook();
    const engine = getVirtualHookEngine();
    const { state, config, history, runtime_errors } = snapshot;
    const is_running = state === 'RUNNING';
    const is_paused = state === 'PAUSED';
    const is_active = is_running || is_paused || state === 'ERROR';

    const updateConfig = (patch: Partial<TSimulationConfig>) => engine.manager.setConfig(patch);

    return (
        <div className='vh'>
            <header className='vh__header'>
                <div className='vh__heading'>
                    <span className='vh__eyebrow'>Virtual Hook</span>
                    <h1 className='vh__title'>Simulation console</h1>
                    <p className='vh__subtitle'>
                        Continuous virtual events, recorded outcomes and runtime health — driven by the Virtual Hook
                        blocks in your workspace.
                    </p>
                </div>
                <div className={`vh-badge vh-badge--${state_tone[state]}`} data-testid='vh-state'>
                    <span className='vh-badge__dot' />
                    {state}
                </div>
            </header>

            <section className='vh-card vh-card--controls'>
                <div className='vh-card__head'>
                    <h2 className='vh-card__title'>Controls</h2>
                    <span className='vh-card__meta'>
                        {snapshot.simulation_id ? `Run ${snapshot.simulation_id}` : 'No active run'}
                    </span>
                </div>
                <div className='vh-controls'>
                    <button
                        type='button'
                        className='vh-btn vh-btn--primary'
                        onClick={() => engine.start()}
                        disabled={is_running}
                    >
                        Start
                    </button>
                    <button
                        type='button'
                        className='vh-btn'
                        onClick={() => engine.pause()}
                        disabled={!is_running}
                    >
                        Pause
                    </button>
                    <button
                        type='button'
                        className='vh-btn'
                        onClick={() => engine.resume()}
                        disabled={!(is_paused || state === 'ERROR')}
                    >
                        Resume
                    </button>
                    <button
                        type='button'
                        className='vh-btn'
                        onClick={() => engine.stop()}
                        disabled={!is_active}
                    >
                        Stop
                    </button>
                    <button type='button' className='vh-btn vh-btn--ghost' onClick={() => engine.reset()}>
                        Reset
                    </button>
                    {onOpenBotBuilder && (
                        <button type='button' className='vh-btn vh-btn--link' onClick={onOpenBotBuilder}>
                            Add blocks
                        </button>
                    )}
                </div>
                <p className='vh-card__note'>
                    Events are generated every {config.interval_ms} ms and the simulation keeps running until it is
                    stopped manually.
                </p>
            </section>

            <section className='vh-stats'>
                <StatCard label='Total events' value={snapshot.total_events} />
                <StatCard label='Successful' value={snapshot.successful} tone='success' />
                <StatCard label='Unsuccessful' value={snapshot.unsuccessful} tone='danger' />
                <StatCard label='Simulation runs' value={snapshot.runs} />
                <StatCard label='Runtime errors' value={snapshot.errors} tone={snapshot.errors ? 'danger' : undefined} />
                <StatCard label='Last event' value={formatTime(snapshot.last_event_at)} />
            </section>

            <div className='vh-grid'>
                <section className='vh-card'>
                    <div className='vh-card__head'>
                        <h2 className='vh-card__title'>Simulation activity</h2>
                        <span className='vh-card__meta'>{history.length} recorded</span>
                    </div>
                    {history.length === 0 ? (
                        <p className='vh-empty'>No events yet. Start a simulation to generate them.</p>
                    ) : (
                        <ul className='vh-activity'>
                            {[...history]
                                .slice(-8)
                                .reverse()
                                .map(event => (
                                    <li key={event.id} className='vh-activity__row'>
                                        <span
                                            className={`vh-dot vh-dot--${
                                                event.outcome === 'success' ? 'success' : 'danger'
                                            }`}
                                        />
                                        <span className='vh-activity__id'>{event.id}</span>
                                        <span className='vh-activity__label'>
                                            {event.label ?? (event.source === 'auto' ? 'simulated event' : 'recorded')}
                                        </span>
                                        <span className='vh-activity__time'>{formatTime(event.timestamp)}</span>
                                    </li>
                                ))}
                        </ul>
                    )}
                </section>

                <section className='vh-card'>
                    <div className='vh-card__head'>
                        <h2 className='vh-card__title'>Configuration</h2>
                        <span className='vh-card__meta'>Applies to the next event</span>
                    </div>
                    <div className='vh-config'>
                        <NumberField
                            label='Event interval (ms)'
                            hint='100 – 60000'
                            value={config.interval_ms}
                            min={100}
                            max={60000}
                            step={100}
                            onChange={value => updateConfig({ interval_ms: value })}
                        />
                        <NumberField
                            label='Success rate (%)'
                            hint='Share of events that succeed'
                            value={config.success_rate}
                            min={0}
                            max={100}
                            onChange={value => updateConfig({ success_rate: value })}
                        />
                        <NumberField
                            label='Max events'
                            hint='0 keeps running until stopped'
                            value={config.max_events}
                            min={0}
                            onChange={value => updateConfig({ max_events: value })}
                        />
                        <NumberField
                            label='Error rate (%)'
                            hint='Chance of a recoverable error'
                            value={config.error_rate}
                            min={0}
                            max={100}
                            onChange={value => updateConfig({ error_rate: value })}
                        />
                    </div>
                </section>
            </div>

            <section className='vh-card'>
                <div className='vh-card__head'>
                    <h2 className='vh-card__title'>Runtime errors</h2>
                    <span className='vh-card__meta'>{runtime_errors.length} total</span>
                </div>
                {runtime_errors.length === 0 ? (
                    <p className='vh-empty'>No runtime errors recorded.</p>
                ) : (
                    <ul className='vh-errors'>
                        {runtime_errors.slice(0, 6).map(error => (
                            <li key={error.id} className='vh-errors__row'>
                                <span className={`vh-tag vh-tag--${error.resolved ? 'resolved' : 'active'}`}>
                                    {error.resolved ? 'recovered' : 'open'}
                                </span>
                                <span className='vh-errors__message'>{error.message}</span>
                                <span className='vh-activity__time'>{formatTime(error.timestamp)}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <section className='vh-card'>
                <div className='vh-card__head'>
                    <h2 className='vh-card__title'>Historical records</h2>
                    <span className='vh-card__meta'>Latest {Math.min(history.length, 12)}</span>
                </div>
                {history.length === 0 ? (
                    <p className='vh-empty'>History is empty.</p>
                ) : (
                    <div className='vh-table__wrap'>
                        <table className='vh-table'>
                            <thead>
                                <tr>
                                    <th>Event ID</th>
                                    <th>Outcome</th>
                                    <th>Source</th>
                                    <th>Label</th>
                                    <th>Timestamp</th>
                                </tr>
                            </thead>
                            <tbody>
                                {[...history]
                                    .slice(-12)
                                    .reverse()
                                    .map(event => (
                                        <tr key={event.id}>
                                            <td className='vh-table__mono'>{event.id}</td>
                                            <td>
                                                <span
                                                    className={`vh-tag vh-tag--${
                                                        event.outcome === 'success' ? 'success' : 'danger'
                                                    }`}
                                                >
                                                    {event.outcome}
                                                </span>
                                            </td>
                                            <td>{event.source}</td>
                                            <td>{event.label ?? '—'}</td>
                                            <td>{formatTime(event.timestamp)}</td>
                                        </tr>
                                    ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </div>
    );
});

export default VirtualHookPanel;
