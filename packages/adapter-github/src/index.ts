import * as core from "@actions/core";
import { IuPipesReader, RuntimeDetector, RuntimeVersionResolver, PlanBuilder } from "@leevelop/delivery-engine-core";
import type { Goal, Runtime } from "@leevelop/delivery-engine-core";

function normalizeWorkingDir(wd?: string): string {
  const raw = (wd ?? ".").trim();
  const cleaned = raw.replace(/\\/g, "/").replace(/\/+$/g, "");
  return cleaned.length ? cleaned : ".";
}

function normalizeGoal(g?: string): Goal {
  const v = (g ?? "ci").toLowerCase().trim();
  if (v === "pr-check" || v === "ci" || v === "release") return v;
  return "ci";
}

function normalizeRuntime(r?: string): Runtime | "auto" {
  const v = (r ?? "auto").toLowerCase().trim();
  if (v === "auto") return "auto";
  if (v === "node" || v === "java" || v === "python" || v === "go") return v;
  return "auto";
}

async function run(): Promise<void> {
  try {
    const workspace = process.env.GITHUB_WORKSPACE ?? process.cwd();
    const cfg = IuPipesReader.read(workspace);
    const project = cfg.project ?? {};

    const workingDirectory = normalizeWorkingDir(project["working-directory"]);
    const goal = normalizeGoal(project.goal);

    let runtime = normalizeRuntime(project.runtime);
    if (runtime === "auto") runtime = RuntimeDetector.detect(workspace, workingDirectory);

    let rv = String(project["runtime-version"] ?? "auto").trim().toLowerCase();
    const runtimeVersion =
      rv === "auto" || rv === ""
        ? RuntimeVersionResolver.resolve({ workspace, workingDirectory, runtime })
        : RuntimeVersionResolver.normalize(rv);

    const { plan } = PlanBuilder.build({
      workspace,
      workingDirectory,
      runtime,
      runtimeVersion,
      goal,
      project
    });

    core.setOutput("runtime", runtime);
    core.setOutput("runtime_version", runtimeVersion);
    core.setOutput("working_directory", workingDirectory);
    core.setOutput("plan_json", JSON.stringify(plan));

    core.setOutput("cmd_pre_install", plan.phases.pre_install.join("\n"));
    core.setOutput("cmd_install", plan.phases.install.join("\n"));
    core.setOutput("cmd_pre_build", plan.phases.pre_build.join("\n"));
    core.setOutput("cmd_build", plan.phases.build.join("\n"));
    core.setOutput("cmd_test", plan.phases.test.join("\n"));
    // Si tu plan ya incluye publish:
    core.setOutput("cmd_publish", (plan.phases as any).publish?.join("\n") ?? "");

    core.info(`runtime=${runtime}`);
    core.info(`runtime_version=${runtimeVersion}`);
    core.info(`working_directory=${workingDirectory}`);
    core.info(`goal=${goal}`);
  } catch (e: any) {
    core.setFailed(e?.message ?? String(e));
  }
}

void run();