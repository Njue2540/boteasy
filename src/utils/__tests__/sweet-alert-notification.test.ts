const mock_fire = jest.fn();

jest.mock('sweetalert2', () => ({
    __esModule: true,
    default: { fire: (...args: unknown[]) => mock_fire(...args) },
}));

import { showSweetAlertNotification } from '../sweet-alert-notification';

describe('showSweetAlertNotification', () => {
    beforeEach(() => {
        mock_fire.mockClear();
    });

    it('shows a toast with the icon matching the notification colour', () => {
        showSweetAlertNotification('Bot started', 'journal__text--success');

        expect(mock_fire).toHaveBeenCalledTimes(1);
        expect(mock_fire.mock.calls[0][0]).toEqual(
            expect.objectContaining({
                icon: 'success',
                title: 'Bot started',
                toast: true,
                showConfirmButton: false,
            })
        );
    });

    it('maps warn, error and info colours', () => {
        showSweetAlertNotification('careful', 'journal__text--warn');
        showSweetAlertNotification('failed', 'journal__text--error');
        showSweetAlertNotification('fyi', 'journal__text--info');

        expect(mock_fire.mock.calls.map(call => call[0].icon)).toEqual(['warning', 'error', 'info']);
    });

    it('falls back to an info toast when no colour is given', () => {
        showSweetAlertNotification('plain message');

        expect(mock_fire.mock.calls[0][0].icon).toBe('info');
    });

    it('ignores empty messages', () => {
        showSweetAlertNotification('');
        showSweetAlertNotification(null);
        showSweetAlertNotification(undefined);

        expect(mock_fire).not.toHaveBeenCalled();
    });
});
