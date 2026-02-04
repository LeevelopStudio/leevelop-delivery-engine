export class Versioning {
  static resolveImageTag(params: {
    gitSha: string;
    refName?: string;
    semver?: string;
  }): string {
    if (params.semver) {
      return params.semver;
    }
    const shortSha = params.gitSha.substring(0, 7);
    return `dev.${shortSha}`;
  }
}