// Shared form controls. They keep the label / input / error markup consistent
// across every module and surface validation messages from utils/validation.

const FIELD_BASE =
  'w-full rounded border bg-light-surface text-light-on-surface font-body text-body-md py-2 px-3 focus:outline-none focus:ring-1 tabular-nums';

function fieldClass(error) {
  return error
    ? `${FIELD_BASE} border-light-error focus:border-light-error focus:ring-light-error`
    : `${FIELD_BASE} border-light-outline-variant focus:border-light-primary focus:ring-light-primary`;
}

function FieldWrapper({ id, label, error, hint, required, children, className = '' }) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {label && (
        <label htmlFor={id} className="font-label text-label-md text-light-on-surface">
          {label}
          {required && <span className="text-light-error"> *</span>}
        </label>
      )}
      {children}
      {error && (
        <p role="alert" className="font-body text-body-sm text-light-error">
          {error}
        </p>
      )}
      {!error && hint && (
        <p className="font-body text-body-sm text-light-on-surface-variant">{hint}</p>
      )}
    </div>
  );
}

export function TextField({ id, label, error, hint, required, className, ...rest }) {
  return (
    <FieldWrapper id={id} label={label} error={error} hint={hint} required={required} className={className}>
      <input id={id} className={fieldClass(error)} aria-invalid={Boolean(error)} {...rest} />
    </FieldWrapper>
  );
}

export function TextAreaField({ id, label, error, hint, required, className, ...rest }) {
  return (
    <FieldWrapper id={id} label={label} error={error} hint={hint} required={required} className={className}>
      <textarea id={id} className={fieldClass(error)} aria-invalid={Boolean(error)} {...rest} />
    </FieldWrapper>
  );
}

export function SelectField({
  id,
  label,
  error,
  hint,
  required,
  options = [],
  placeholder,
  className,
  children,
  ...rest
}) {
  return (
    <FieldWrapper id={id} label={label} error={error} hint={hint} required={required} className={className}>
      <select id={id} className={fieldClass(error)} aria-invalid={Boolean(error)} {...rest}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
        {children}
      </select>
    </FieldWrapper>
  );
}
