import { Field, inputStyles } from "./ui";

export function AccountFields({ errors = {}, email }: { errors?: Record<string, string>; email?: string }) {
  return (
    <>
      <Field label="Your name" name="name" error={errors.name}>
        <input id="name" name="name" autoComplete="name" className={inputStyles} required maxLength={100} />
      </Field>
      <Field label="Email" name="email" error={errors.email}>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          className={inputStyles}
          required
          defaultValue={email}
          readOnly={Boolean(email)}
        />
      </Field>
      <Field label="Password" name="password" hint="At least 10 characters." error={errors.password}>
        <input id="password" name="password" type="password" autoComplete="new-password" className={inputStyles} required minLength={10} />
      </Field>
    </>
  );
}
