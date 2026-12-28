"""Publish a GitHub release for an already deployed commit. Run only from CI."""
import os
import re
import subprocess

VERSION = re.compile(r'v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)')


def output(*args):
    return subprocess.check_output(args, text=True).strip()


def release_plan(tags, current, subject):
    """Return the tag, notes baseline and whether we need to create the tag."""
    versions = sorted((tuple(map(int, m.groups())), tag) for tag in tags
                      if (m := VERSION.fullmatch(tag)))
    existing = [tag for _, tag in versions if tag in current]
    if existing:
        if len(existing) != 1 or existing[0] != versions[-1][1]:
            raise ValueError('Ambiguous or superseded deployment. Check release history.')
        return existing[0], versions[-2][1] if len(versions) > 1 else None, False
    if not versions:
        return 'v1.0.0', None, True
    (major, minor, patch), previous = versions[-1]
    if subject.startswith('[major] '):
        return f'v{major + 1}.0.0', previous, True
    if subject.startswith('[minor] '):
        return f'v{major}.{minor + 1}.0', previous, True
    return f'v{major}.{minor}.{patch + 1}', previous, True


def publish():
    sha = os.environ['GITHUB_SHA']
    if os.environ['GITHUB_REF'] != 'refs/heads/hugo' or output('git', 'rev-parse', 'HEAD') != sha:
        raise SystemExit('Expected the deployed hugo commit')
    tag, previous, create = release_plan(
        output('git', 'tag', '--list', 'v*').splitlines(),
        output('git', 'tag', '--points-at', sha).splitlines(),
        output('git', 'log', '-1', '--format=%s', sha))
    if previous:
        subprocess.run(['git', 'merge-base', '--is-ancestor', previous, sha], check=True)
    if create:
        subprocess.run(['git', '-c', 'user.name=github-actions[bot]', '-c',
                        'user.email=41898282+github-actions[bot]@users.noreply.github.com',
                        'tag', '-a', tag, sha, '-m', f'Production deployment {tag}'], check=True)
        subprocess.run(['git', 'push', '--quiet', 'origin', f'refs/tags/{tag}'], check=True)
    else:
        # Recover if tagging succeeded but creating the release failed.
        releases = output('gh', 'api', '--paginate', 'repos/{owner}/{repo}/releases',
                          '--jq', '.[] | select(.draft == false) | .tag_name')
        if tag in releases.splitlines():
            print(f'{tag} is already published for {sha}')
            return
    run = f"{os.environ['GITHUB_SERVER_URL']}/{os.environ['GITHUB_REPOSITORY']}/actions/runs/{os.environ['GITHUB_RUN_ID']}"
    notes = f"Deployed commit `{sha}` · [Production workflow]({run})"
    args = ['gh', 'release', 'create', tag, '--verify-tag', '--title', tag,
            '--notes', notes, '--generate-notes']
    if previous:
        args.extend(['--notes-start-tag', previous])
    subprocess.run(args, check=True)


if __name__ == '__main__':
    publish()
