import * as React from 'react';
import './empty-state.css';
export type EmptyStateProps = Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> & {
    /** A glyph shown in a soft tile above the title. Decorative. */
    icon?: React.ReactNode;
    /** What is missing or what happened, in a few words. */
    title: React.ReactNode;
    /** One or two sentences: why it is empty and what to do next. */
    description?: React.ReactNode;
    /** The next step: usually one `Button`. */
    action?: React.ReactNode;
    /** `regular` fills a page or panel; `compact` fits a list or a card. Default `regular`. */
    size?: 'regular' | 'compact';
};
/**
 * A centred message for a list or panel with nothing to show: an icon, a title, a sentence and the
 * next step. Use it for first-run, filtered-out and failed-to-load states; always offer an action
 * when there is one.
 */
export declare const EmptyState: React.ForwardRefExoticComponent<Omit<React.HTMLAttributes<HTMLDivElement>, "title"> & {
    /** A glyph shown in a soft tile above the title. Decorative. */
    icon?: React.ReactNode;
    /** What is missing or what happened, in a few words. */
    title: React.ReactNode;
    /** One or two sentences: why it is empty and what to do next. */
    description?: React.ReactNode;
    /** The next step: usually one `Button`. */
    action?: React.ReactNode;
    /** `regular` fills a page or panel; `compact` fits a list or a card. Default `regular`. */
    size?: "regular" | "compact";
} & React.RefAttributes<HTMLDivElement>>;
//# sourceMappingURL=empty-state.d.ts.map