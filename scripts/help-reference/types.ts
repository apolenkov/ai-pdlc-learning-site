export type ReferenceRole = Readonly<{
  name: string;
  group: string;
  responsibility: string;
  where: string;
  environmentProfile: string;
  allowedActions: string;
  confirms: string;
  evidence: string;
}>;

export type ReferenceGlossaryEntry = Readonly<{ term: string; definition: string }>;

export type ReferenceGlossaryGroup = Readonly<{
  key: string;
  label: string;
  description: string;
  entries: readonly ReferenceGlossaryEntry[];
}>;

export type ReferenceSource = Readonly<{ label: string; url: string }>;

/** An outside article of the reading page: it has a publication date or the date of its last update. */
export type ReadingArticle = Readonly<
  { title: string; url: string; benefit: string } & (
    { published: string; updated?: never } | { updated: string; published?: never }
  )
>;

export type HelpReferenceCatalog = Readonly<{
  roles: readonly ReferenceRole[];
  glossaryGroups: readonly ReferenceGlossaryGroup[];
  sources: readonly ReferenceSource[];
}>;
