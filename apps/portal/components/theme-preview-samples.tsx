// SPDX-License-Identifier: Apache-2.0
import type { CSSProperties } from 'react';
import { MethodBadge, ProposalBadge } from '@portal/ui';
import { asPalette, type PreviewMode, type ThemeValues } from '../lib/theme';

export function ThemePreviewSamples({ values, mode }: { values: ThemeValues; mode: PreviewMode }) {
  const colors = asPalette(values.colors[mode], mode);
  const style = {
    '--code-bg': colors.codeBg,
    '--code-fg': colors.codeFg,
    '--code-muted': colors.codeMuted,
    '--code-border': colors.codeBorder,
    '--proposal': colors.proposal,
    '--proposal-fg': colors.proposalFg,
    '--m-get': colors.mGet,
    '--m-get-bg': colors.mGetBg,
    '--m-post': colors.mPost,
    '--m-post-bg': colors.mPostBg,
    '--m-patch': colors.mPatch,
    '--m-patch-bg': colors.mPatchBg,
    '--m-delete': colors.mDelete,
    '--m-delete-bg': colors.mDeleteBg,
    '--hover-shadow': `0 4px 14px ${colors.hoverShadow}`,
    '--input': 'var(--input)',
  } as CSSProperties;
  return (
    <div className="theme-samples" style={style} data-theme={mode}>
      <div className="code-panel">
        <div className="code-panel-tabs">
          <span className="code-tab is-selected">curl</span>
        </div>
        <pre className="code-panel-body">
          <span className="code-comment"># Sample request</span>
          {'\n'}
          curl https://example.com
          {'\n'}
          accept: application/json
        </pre>
      </div>
      <div className="row">
        <MethodBadge method="GET" />
        <MethodBadge method="POST" />
        <MethodBadge method="PATCH" />
        <MethodBadge method="DELETE" />
        <ProposalBadge />
      </div>
      <div className="theme-sample-cards">
        <div className="card">Card</div>
        <div className="card is-hover">Card on hover</div>
      </div>
    </div>
  );
}
