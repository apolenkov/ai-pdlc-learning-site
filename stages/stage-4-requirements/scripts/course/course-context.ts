import type { ServiceLock } from "../config.js";
import { assertImportedPlanningMatchesSource } from "./imported-planning.js";
import { assertInheritedTraceability } from "./inherited-traceability.js";
import {
  capturedSha,
  type PlanningProvenance,
  provenancePath,
  readPlanningProvenance,
  requireFile,
  requireInheritedFile,
} from "./planning-provenance.js";
import { keepsAllTasksPending } from "./planning-tree.js";

export type { PlanningProvenance };
export { assertInheritedTraceability, capturedSha, readPlanningProvenance, requireInheritedFile };

function assertTransferShas(
  transfer: string,
  provenance: PlanningProvenance,
  lock: ServiceLock,
): void {
  const sourceSha = capturedSha(transfer, "Planning source SHA");
  const contextSha = capturedSha(transfer, "Service context SHA in `services.lock.yaml`");
  if (sourceSha !== provenance.source.commit) {
    throw new Error(
      `prepared course context planning SHA ${sourceSha} does not match ${provenancePath} ${provenance.source.commit}`,
    );
  }
  if (contextSha !== lock.commit) {
    throw new Error(
      `prepared course context service SHA ${contextSha} does not match services.lock.yaml ${lock.commit}`,
    );
  }
}

function assertNoPlaceholders(content: string, message: string): void {
  if (/<[A-Z0-9_]+>/u.test(content)) throw new Error(message);
}

function assertTransferRepository(transfer: string, provenance: PlanningProvenance): void {
  if (!transfer.includes(provenance.source.repository)) {
    throw new Error(
      `docs/course/stage-3-transfer.md does not name planning source repository ${provenance.source.repository}`,
    );
  }
  assertNoPlaceholders(
    transfer,
    "docs/course/stage-3-transfer.md still contains template placeholders",
  );
}

async function assertChangeTransfer(
  projectRoot: string,
  changeRoot: string,
  transfer: string,
): Promise<void> {
  if (!transfer.includes(changeRoot)) {
    throw new Error(
      `docs/course/stage-3-transfer.md does not name imported active Change path ${changeRoot}`,
    );
  }
  const tasks = await requireFile(projectRoot, `${changeRoot}/tasks.md`);
  if (!keepsAllTasksPending(tasks)) {
    throw new Error(`${changeRoot}/tasks.md must keep all implementation tasks pending`);
  }
}

async function assertImportedChangesTransfer(
  projectRoot: string,
  transfer: string,
  provenance: PlanningProvenance,
): Promise<void> {
  await provenance.imports.activeChanges.reduce(async (previous, change) => {
    await previous;
    await assertChangeTransfer(projectRoot, `openspec/changes/${change}`, transfer);
  }, Promise.resolve());
}

function assertTransferMainSpecs(transfer: string, provenance: PlanningProvenance): void {
  if (!transfer.includes(provenance.imports.mainSpecsRoot)) {
    throw new Error(
      `docs/course/stage-3-transfer.md does not name imported main specs root ${provenance.imports.mainSpecsRoot}`,
    );
  }
}

export type PreparedCourseContextOptions = Readonly<{
  projectRoot: string;
  lock: ServiceLock;
  sourceWorkspace: string;
  provenance?: PlanningProvenance;
  environment?: NodeJS.ProcessEnv;
}>;

export async function assertPreparedCourseContext(
  options: PreparedCourseContextOptions,
): Promise<void> {
  const { projectRoot, lock, sourceWorkspace } = options;
  const provenance = options.provenance ?? (await readPlanningProvenance(projectRoot));
  const transfer = await requireFile(projectRoot, "docs/course/stage-3-transfer.md");
  const traceability = await requireFile(projectRoot, "docs/course/requirements-traceability.md");
  assertTransferShas(transfer, provenance, lock);
  assertTransferRepository(transfer, provenance);
  await assertImportedChangesTransfer(projectRoot, transfer, provenance);
  assertTransferMainSpecs(transfer, provenance);
  assertNoPlaceholders(
    traceability,
    "docs/course/requirements-traceability.md still contains inherited-context placeholders",
  );
  await assertInheritedTraceability(projectRoot, traceability, provenance);
  await assertImportedPlanningMatchesSource({
    projectRoot,
    sourceWorkspace,
    provenance,
    environment: options.environment ?? process.env,
  });
}
