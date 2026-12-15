// @ts-nocheck — vendored bot code with known upstream type gaps; see AGENTS.md
import React from 'react';
import { observer } from 'mobx-react-lite';
import Button from '@/components/shared_ui/button';
import { Localize } from '@deriv-com/translations';
import { useStore } from '@/hooks/useStore';

/**
 * Pause / Resume controls for the running strategy.
 *
 * Pause holds the strategy at its next step boundary (the session and any open
 * contract keep running) and Resume continues from the block it stopped on.
 */
const RunPanelControls = observer(() => {
    const { run_panel } = useStore();
    const { is_paused, is_running, onPauseButtonClick, onResumeButtonClick } = run_panel;

    return (
        <div className='run-panel__controls'>
            <Button
                id='db-run-panel__pause-button'
                className='run-panel__controls-button'
                disabled={!is_running || is_paused}
                onClick={onPauseButtonClick}
                secondary
            >
                <span>
                    <Localize i18n_default_text='Pause' />
                </span>
            </Button>
            <Button
                id='db-run-panel__resume-button'
                className='run-panel__controls-button run-panel__controls-button--resume'
                disabled={!is_paused}
                onClick={onResumeButtonClick}
                has_effect
            >
                <span>
                    <Localize i18n_default_text='Resume' />
                </span>
            </Button>
        </div>
    );
});

export default RunPanelControls;
