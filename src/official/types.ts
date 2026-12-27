export type Source = { id: string; title: string; url: string; publisher: string; checkedOn: string };
export type OfficialRule = { title: string; text: string; must: boolean; source: string };
export type Requirements = { legal: OfficialRule[]; stage: OfficialRule[]; sources: Source[] };
