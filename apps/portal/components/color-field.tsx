// SPDX-License-Identifier: Apache-2.0
'use client';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Input, Label } from '@portal/ui';
import { COLOR_PICKER_FALLBACK, HEX_ERROR, normalizeHex, normalizeShadow, OPACITY_ERROR, shadowFrom, shadowParts, SHADOW_ERROR } from '../lib/theme';
export function ColorField({
  id,
  label,
  hint,
  value,
  onChange,
  onInvalid,
  error,
  warning,
  disabled,
}: {
  id: string;
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  onInvalid?: (message: string | undefined) => void;
  error?: string;
  warning?: ReactNode;
  disabled?: boolean;
}) {
  const hintId = useId();
  const errorId = useId();
  const warningId = useId();
  const [text, setText] = useState(value);
  const [localError, setLocalError] = useState<string>();
  useEffect(() => {
    setText(value);
    setLocalError(undefined);
  }, [value]);
  const shown = error || localError;
  const hasWarning = Array.isArray(warning) ? warning.length > 0 : Boolean(warning);
  const described = [hintId, shown ? errorId : '', hasWarning ? warningId : ''].filter(Boolean).join(' ') || undefined;
  function commit(next: string) {
    const normal = normalizeHex(next);
    if (!normal) {
      setLocalError(HEX_ERROR);
      onInvalid?.(HEX_ERROR);
      return;
    }
    setText(normal);
    setLocalError(undefined);
    onInvalid?.(undefined);
    if (normal !== value) onChange(normal);
  }
  return (
    <div className="theme-color">
      <Label htmlFor={id}>{label}</Label>
      <div className="theme-color-controls">
        <input
          className="theme-swatch"
          type="color"
          value={/^#[0-9a-f]{6}$/i.test(value) ? value : COLOR_PICKER_FALLBACK}
          aria-label={`${label} colour picker`}
          disabled={disabled}
          onChange={(event) => {
            setText(event.target.value);
            setLocalError(undefined);
            onInvalid?.(undefined);
            onChange(event.target.value);
          }}
        />
        <Input
          id={id}
          className="mono theme-hex"
          value={text}
          maxLength={7}
          spellCheck={false}
          autoCapitalize="off"
          disabled={disabled}
          aria-invalid={shown ? true : undefined}
          aria-describedby={described}
          onChange={(event) => {
            const next = event.target.value;
            setText(next);
            const trimmed = next.trim();
            const normal = normalizeHex(trimmed);
            const complete = trimmed.replace(/^#/, '').length === 6;
            if (normal && complete) {
              setLocalError(undefined);
              onInvalid?.(undefined);
              if (normal !== value) onChange(normal);
            }
          }}
          onBlur={() => commit(text)}
        />
      </div>
      <span className="hint" id={hintId}>
        {hint}
      </span>
      {shown && (
        <span className="field-error" id={errorId}>
          ⚠ {shown}
        </span>
      )}
      {hasWarning && <div id={warningId}>{warning}</div>}
    </div>
  );
}

export function ShadowField({
  id,
  value,
  onChange,
  onInvalid,
  error,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onInvalid?: (message: string | undefined) => void;
  error?: string;
  disabled?: boolean;
}) {
  const hintId = useId();
  const errorId = useId();
  const opacityId = `${id}-opacity`;
  const parts = shadowParts(value) ?? { color: COLOR_PICKER_FALLBACK, opacity: 0 };
  const [text, setText] = useState(parts.color);
  const [opacityText, setOpacityText] = useState(String(parts.opacity));
  const [localError, setLocalError] = useState<string>();
  useEffect(() => {
    const next = shadowParts(value);
    if (!next) return;
    setText(next.color);
    setOpacityText(String(next.opacity));
    setLocalError(undefined);
  }, [value]);
  const shown = error || localError;
  function commitHex(next: string) {
    const eight = normalizeShadow(next);
    if (eight) {
      setLocalError(undefined);
      onInvalid?.(undefined);
      if (eight !== value) onChange(eight);
      return;
    }
    const combined = shadowFrom(next, parts.opacity);
    if (!combined) {
      setLocalError(SHADOW_ERROR);
      onInvalid?.(SHADOW_ERROR);
      return;
    }
    setText(combined.slice(0, 7));
    setLocalError(undefined);
    onInvalid?.(undefined);
    if (combined !== value) onChange(combined);
  }
  function commitOpacity(next: string) {
    const parsed = Number(next);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 100) {
      setLocalError(OPACITY_ERROR);
      onInvalid?.(OPACITY_ERROR);
      return;
    }
    const combined = shadowFrom(parts.color, parsed);
    if (!combined) {
      setLocalError(SHADOW_ERROR);
      onInvalid?.(SHADOW_ERROR);
      return;
    }
    setOpacityText(String(parsed));
    setLocalError(undefined);
    onInvalid?.(undefined);
    if (combined !== value) onChange(combined);
  }
  return (
    <div className="theme-shadow">
      <div className="theme-color">
        <Label htmlFor={id}>Shadow colour</Label>
        <div className="theme-color-controls">
          <input
            className="theme-swatch"
            type="color"
            value={/^#[0-9a-f]{6}$/i.test(parts.color) ? parts.color : COLOR_PICKER_FALLBACK}
            aria-label="Shadow colour picker"
            disabled={disabled}
            onChange={(event) => {
              const combined = shadowFrom(event.target.value, parts.opacity);
              if (!combined) return;
              setText(event.target.value);
              setLocalError(undefined);
              onInvalid?.(undefined);
              onChange(combined);
            }}
          />
          <Input
            id={id}
            className="mono theme-hex"
            value={text}
            maxLength={9}
            spellCheck={false}
            autoCapitalize="off"
            disabled={disabled}
            aria-invalid={shown ? true : undefined}
            aria-describedby={hintId}
            onChange={(event) => {
              const next = event.target.value;
              setText(next);
              const eight = normalizeShadow(next.trim());
              if (eight && eight !== value) {
                setLocalError(undefined);
                onInvalid?.(undefined);
                onChange(eight);
              }
            }}
            onBlur={() => commitHex(text)}
          />
        </div>
      </div>
      <div className="theme-color">
        <Label htmlFor={opacityId}>Opacity</Label>
        <div className="theme-opacity">
          <Input
            id={opacityId}
            type="number"
            min={0}
            max={100}
            step={1}
            value={opacityText}
            disabled={disabled}
            aria-invalid={shown ? true : undefined}
            aria-describedby={shown ? errorId : hintId}
            onChange={(event) => setOpacityText(event.target.value)}
            onBlur={() => commitOpacity(opacityText)}
          />
          <span aria-hidden="true">%</span>
        </div>
      </div>
      <span className="hint" id={hintId}>
        Shown under API and product cards on hover.
      </span>
      {shown && (
        <span className="field-error" id={errorId}>
          ⚠ {shown}
        </span>
      )}
    </div>
  );
}
