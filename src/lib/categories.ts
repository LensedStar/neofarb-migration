export const CATEGORY_IDS = ['grunty', 'grunt-emali', 'emali', 'vspomogatelnye', 'neozrc'] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];
