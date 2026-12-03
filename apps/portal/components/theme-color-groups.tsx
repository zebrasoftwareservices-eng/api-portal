// SPDX-License-Identifier: Apache-2.0
'use client';
import { MethodBadge, ProposalBadge } from '@portal/ui';
import { ColorField, ShadowField } from './color-field';
import {
  CODE_FIELDS,
  COLOR_FIELDS,
  METHOD_ROWS,
  PROPOSAL_FIELDS,
  type ContrastWarning,
  type ExtraColorKey,
  type Palette,
  type PreviewMode,
} from '../lib/theme';

export function ThemeColorGroups({
  mode,
  colors,
  warnings,
  errors,
  disabled,
  onChange,
  onInvalid,
}: {
  mode: PreviewMode;
  colors: Palette;
  warnings: ContrastWarning[];
  errors: Record<string, string | undefined>;
  disabled?: boolean;
  onChange: (key: string, value: string) => void;
  onInvalid: (key: string, message: string | undefined) => void;
}) {
  function warningFor(key: string) {
    return warnings
      .filter((warning) => warning.under === key)
      .map((warning) => (
        <div
          key={`${warning.text}-${warning.surface}`}
          id={`theme-warning-${mode}-${warning.under}-${warning.surface}`}
          className="alert warning"
          tabIndex={-1}
        >
          ⚠ Low contrast: <strong>{warning.ratio.toFixed(1)}:1</strong> between {warning.textLabel} and {warning.surfaceLabel}. Text needs at least 4.5:1.
        </div>
      ));
  }
  function field(key: string, label: string, hint: string) {
    return (
      <ColorField
        key={`${mode}.${key}`}
        id={`theme-color-${mode}-${key}`}
        label={label}
        hint={hint}
        value={colors[key as keyof Palette]}
        disabled={disabled}
        error={errors[`${mode}.${key}`]}
        onChange={(value) => onChange(key, value)}
        onInvalid={(message) => onInvalid(`${mode}.${key}`, message)}
        warning={warningFor(key)}
      />
    );
  }
  return (
    <>
      <h3>Base colours</h3>
      <div className="theme-color-grid">
        {COLOR_FIELDS.map((item) => field(item.key, item.label, item.hint))}
      </div>
      <h3>Code panels</h3>
      <div className="theme-color-grid theme-color-pair">
        {CODE_FIELDS.map((item) => field(item.key, item.label, item.hint))}
      </div>
      <h3>HTTP methods</h3>
      {METHOD_ROWS.map((row) => (
        <div className="theme-method-row" key={row.method}>
          <span aria-hidden="true">
            <MethodBadge method={row.method} />
          </span>
          <div className="theme-color-pair">
            {field(row.textKey, row.textLabel, row.textHint)}
            {field(row.fillKey, row.fillLabel, row.fillHint)}
          </div>
        </div>
      ))}
      <h3>Proposal badge</h3>
      <div className="theme-method-row">
        <span aria-hidden="true">
          <ProposalBadge />
        </span>
        <div className="theme-color-pair">
          {PROPOSAL_FIELDS.map((item) => field(item.key, item.label, item.hint))}
        </div>
      </div>
      <h3>Hover shadow</h3>
      <ShadowField
        id={`theme-color-${mode}-hoverShadow`}
        value={colors.hoverShadow}
        disabled={disabled}
        error={errors[`${mode}.hoverShadow`]}
        onChange={(value) => onChange('hoverShadow' satisfies ExtraColorKey, value)}
        onInvalid={(message) => onInvalid(`${mode}.hoverShadow`, message)}
      />
    </>
  );
}
