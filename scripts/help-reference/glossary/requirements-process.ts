import type { ReferenceGlossaryGroup } from '../types.ts';

export const requirementsProcess: ReferenceGlossaryGroup = {
  key: 'requirements-process',
  label: 'Process and requirements',
  description: 'Artifacts, roles, and a verifiable change process.',
  entries: [
    {
      term: 'User story',
      definition:
        'A brief description of a user need and its expected value, usually with acceptance criteria.',
    },
    {
      term: 'Solution design',
      definition:
        "The PDLC stage where the future solution's architecture, data, integrations, interfaces, and non-functional requirements are defined.",
    },
    {
      term: 'MVP',
      definition:
        'Minimum viable product: only the elements needed for an initial practical use and to test the approach.',
    },
    {
      term: 'RACI',
      definition:
        'A responsibility matrix showing who does the work, who is accountable for the result, who is consulted, and who is informed.',
    },
    {
      term: 'Personal data',
      definition:
        'Personal data whose processing and transfer are restricted by legal requirements and internal policies.',
    },
    {
      term: 'Jira',
      definition: 'A work and issue tracking system.',
    },
    {
      term: 'Git',
      definition: 'A version control system that stores change history and supports review.',
    },
    {
      term: 'OpenSpec',
      definition:
        'An approach and toolset for keeping specifications alongside development and managing changes through Git.',
    },
    {
      term: 'ADR',
      definition:
        'Architecture Decision Record: a concise record of an architectural decision, its rationale, and its consequences.',
    },
    {
      term: 'Metarepository',
      definition:
        'A repository with product context and links to code repositories. Requirements usually live in a separate store. In this course, the metarepository itself serves as the store.',
    },
    {
      term: 'Store',
      definition:
        'An OpenSpec Git repository that holds specifications and changes shared by multiple code repositories. Usually separate (for example, <product>-specs); in this course, the product metarepository serves as the store. OpenSpec support is in beta.',
    },
    {
      term: 'Spec-driven development',
      definition:
        'Development in which an agreed specification is the primary point of control for changes.',
    },
    {
      term: 'API',
      definition:
        'An interface through which systems and tools exchange data and perform authorized actions.',
    },
    {
      term: 'CI/CD',
      definition: 'An automated pipeline for building, checking, and delivering changes.',
    },
    {
      term: 'Checklist',
      definition: 'A short list of required items to check before proceeding.',
    },
    {
      term: 'Cross review',
      definition:
        'A review by another specialist with the same role, such as an analyst from another product or team.',
    },
    {
      term: 'Version comparison',
      definition:
        'A side-by-side or otherwise clear comparison of two document, specification, or code versions.',
    },
    {
      term: 'Lead time',
      definition: 'The total time from a need arising to the completed outcome.',
    },
    {
      term: 'Cycle time',
      definition: 'The time spent actively working on a task, from start to completion.',
    },
    {
      term: 'Rework',
      definition:
        'Work that must be repeated because of missed requirements, errors, changes, or inadequate quality.',
    },
    {
      term: 'Traceability',
      definition:
        'The ability to follow links from a need and requirement through a task, code, test, and acceptance.',
    },
    {
      term: 'Merge request (MR)',
      definition:
        'A proposal to merge changes from one branch into another (called a pull request, PR, in GitHub). Reviewers inspect the diff and leave comments. The product owner approves a requirements request; the tech lead accepts a code request after review.',
    },
    {
      term: 'Fork',
      definition:
        'A personal copy of a repository on GitLab, used for projects that use the Fork workflow.',
    },
    {
      term: 'Intent (intent.md)',
      definition:
        "An Intent record: one short document for one request, kept in Git alongside the code. It captures the problem in the user's words, a measurable impact with a review date, and the scope.",
    },
    {
      term: 'PDLC',
      definition:
        'The product development life cycle, from intent through monitoring. Intent and plan is the first stage. Its accepted, versioned Intent record becomes the input to requirements analysis.',
    },
    {
      term: 'Product',
      definition:
        'A business entity defined by its users, tasks, and boundaries. It includes components and is not the same as any one repository.',
    },
    {
      term: 'Revision',
      definition: 'A commit hash or tag.',
    },
    {
      term: 'SHA',
      definition: 'The full hash of a commit.',
    },
    {
      term: 'change-N',
      definition: 'An identifier for an item in the change plan in intent.md.',
    },
    {
      term: 'design.md',
      definition: 'A description of the solution design, authored by the architect.',
    },
  ],
};
