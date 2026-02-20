export type EnvName = "dev" | "staging" | "prod";

export type UserContext = {
  id?: string;
  [k: string]: unknown;
};

export type EvaluateResultItem = {
  value: boolean | string | null;
  reason: "disabled" | "targeting" | "rollout" | "default" | "not_found" | "invalid";
  ruleId?: string;
};
