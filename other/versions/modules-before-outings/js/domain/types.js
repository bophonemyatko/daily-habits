// @ts-check
/* The shapes of everything saved in the database. Types only: this file has no code.
   Short field names are what is stored, so they stay until a data migration renames them. */

/**
 * A habit, saved at habits/<id>.
 * @typedef {object} Habit
 * @property {string} id
 * @property {string} name
 * @property {'check' | 'count' | 'page' | 'sleep'} type
 * @property {number} [goal]        Daily goal (count, pages read, hours of sleep).
 * @property {string} [unit]        e.g. "cups", "pages".
 * @property {string} icon
 * @property {string} color         A key of PALETTE.
 * @property {number} [order]       Position in the list.
 * @property {boolean} [archived]
 * @property {string} [since]       YYYY-MM-DD the habit started counting.
 * @property {string[]} [labels]    Named items, like the five prayers.
 * @property {boolean} [makeup]     Named items can be marked "made up" (false turns it off).
 * @property {number[]} [quick]     Quick-add amounts.
 * @property {boolean} [sets]       Log in sets (push-ups style).
 * @property {boolean} [gym]        Can be swapped for a gym workout.
 * @property {number} [gymGoal]     Sets that count as a full workout.
 * @property {number} [total]       Page habits: pages in the book (611 if missing).
 * @property {number} [startPage]   Page habits: where you were before tracking.
 * @property {number} [khatmBase]   Page habits: times finished before tracking.
 */

/**
 * One day, saved at days/<YYYY-MM-DD>. Every field maps habit id -> value.
 * @typedef {object} Day
 * @property {Record<string, number>} [v]    Value: the day's total.
 * @property {Record<string, number>} [b]    Done mask: bit i = named item i done.
 * @property {Record<string, number>} [q]    Made-up mask: bit i = item i made up late.
 * @property {Record<string, number>} [p]    Page reached that day.
 * @property {Record<string, number>} [g]    1 = swapped for a gym workout.
 * @property {Record<string, Exercise[]>} [w] The workout.
 * @property {Record<string, number[]>} [s]  Reps of each set, in order.
 * @property {Record<string, SleepStretch[]>} [z] Sleep stretches.
 * @property {Record<string, number>} [k]    1 = this entry finished the book.
 */

/** @typedef {{ n: string, s: { r: number, kg?: number }[] }} Exercise  One exercise: name and sets (reps, kg). */
/** @typedef {{ s: number, e: number }} SleepStretch  Minutes from midnight; negative = the evening before. */

/**
 * An outing, saved at outings/<id>. Older outings have place/type or places/types instead of stops.
 * @typedef {object} Outing
 * @property {string} d             YYYY-MM-DD.
 * @property {string} [t]           HH:MM or empty.
 * @property {Stop[]} [stops]
 * @property {string[]} [who]       Friends' names.
 * @property {string} [note]
 * @property {number} [rate]        0 to 5 stars.
 * @property {boolean} [again]      Want to go again.
 * @property {number} [at]          Created, in ms.
 * @property {string[]} [places]    Plain copy of every place name.
 * @property {string} [place]       Plain copy of the first place.
 * @property {string[]} [types]     Plain copy of every tag.
 * @property {string} [type]        Plain copy of the first tag.
 */

/** @typedef {{ n: string, t: string[] }} Stop  One place in an outing, with its tags. */

export {};
