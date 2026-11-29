// Server/build-time opt-in only. No public URL parameter can enable this route.
export function isPreviewReplayBuild(env: {
  CF_PAGES?: string;
  CF_PAGES_BRANCH?: string;
}) {
  return (
    env.CF_PAGES === "1" &&
    env.CF_PAGES_BRANCH === "feature/apps-script-integration"
  );
}
