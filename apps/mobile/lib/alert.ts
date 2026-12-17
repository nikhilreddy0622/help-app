import { showDialog, type DialogButton } from '@/components/Dialog';
import { toast } from '@/components/Toast';

const BAD = /^(could ?n['o]t|couldn't|can['’]t|cannot|failed|error|oops|not |no |unable|sorry|too |check|invalid|missing|wrong|please|enter|choose|select|add )/i;
const GOOD = /^(saved|done|sent|copied|updated|deleted|removed|thank|added|submitted|posted|reported|published|all set|success|you're|you are|welcome|blocked|cancelled|closed|linked|requested)/i;

/**
 * Drop-in for React Native's Alert, drawn in the app's own look.
 * With choices (two or more buttons, or one that does something) it opens our dialog; a plain notice becomes a toast.
 */
export const Alert = {
  alert(title: string, message?: string, buttons?: DialogButton[]) {
    const needsChoice = !!buttons && (buttons.length > 1 || !!buttons[0]?.onPress);
    if (needsChoice) return showDialog(title, message, buttons!);
    const both = `${title} ${message ?? ''}`;
    if (BAD.test(title) || /could ?n['o]t|failed|try again/i.test(both)) toast.error(title, message);
    else if (GOOD.test(title)) toast.success(title, message);
    else toast.info(title, message);
  },
};
