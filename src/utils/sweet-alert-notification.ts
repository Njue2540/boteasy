import Swal from 'sweetalert2';

type TNotificationIcon = 'success' | 'info' | 'warning' | 'error';

const NOTIFICATION_ICONS: Record<string, TNotificationIcon> = {
    success: 'success',
    info: 'info',
    warn: 'warning',
    error: 'error',
};

/**
 * Shows a Notify block message as a SweetAlert toast.
 * The journal still receives the same message, so notifications stay in the run panel.
 */
export const showSweetAlertNotification = (message: unknown, class_name?: string) => {
    const text =
        typeof message === 'string' ? message : message instanceof Error ? message.message : (message ?? '');
    if (!text) return;

    const notification_type = class_name?.replace('journal__text--', '') ?? '';

    Swal.fire({
        toast: true,
        position: 'top-end',
        icon: NOTIFICATION_ICONS[notification_type] ?? 'info',
        title: String(text),
        showConfirmButton: false,
        timer: 5000,
        timerProgressBar: true,
    });
};
