"use client";

import { Button } from "@ui-sdk/react/button";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  alertMessage,
  badge,
  buttonPrimary,
  buttonQuiet,
  buttonSecondary,
  card,
  fieldInput,
  fieldLabel,
  headingPlate,
} from "@/app/ui/classes";
import {
  generateHostPassword,
  MIN_HOST_PASSWORD_LENGTH,
  type HostAction,
  type HostListResponse,
  type HostSummary,
} from "@/lib/hosts-contract";
import { SignOutButton } from "../sign-out-button";

function formatCreatedDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

type CredentialsBanner = {
  heading: string;
  username: string;
  password: string;
};

export function HostsManager({
  currentHostId,
  initialHosts,
  initialPassword,
}: {
  currentHostId: string;
  initialHosts: HostSummary[];
  initialPassword: string;
}) {
  const router = useRouter();
  const [hosts, setHosts] = useState<HostSummary[]>(initialHosts);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState(initialPassword);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [credentials, setCredentials] = useState<CredentialsBanner | null>(
    null,
  );
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [removeTargetId, setRemoveTargetId] = useState<string | null>(null);

  async function refreshHosts() {
    const response = await fetch("/host/hosts/api", { cache: "no-store" });
    if (response.status === 401) {
      router.replace("/host/sign-in");
      return;
    }
    if (!response.ok) {
      throw new Error("Could not load the latest host list. Try again.");
    }
    const data = (await response.json()) as HostListResponse;
    setHosts(data.hosts);
  }

  async function postHostAction(payload: HostAction) {
    setBusy(true);
    setErrorMessage("");
    setStatusMessage("");
    try {
      const response = await fetch("/host/hosts/api", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await response.json();
      if (!response.ok) {
        if (response.status === 401) router.replace("/host/sign-in");
        throw new Error(body.error ?? "The host action could not be completed.");
      }
      try {
        await refreshHosts();
      } catch (refreshError) {
        setErrorMessage(
          refreshError instanceof Error
            ? refreshError.message
            : "Could not load the latest host list. Try again.",
        );
      }
      return body;
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "The host action could not be completed.",
      );
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateHost(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submittedPassword = password;
    const created = (await postHostAction({
      action: "create",
      name,
      username,
      email,
      password: submittedPassword,
    })) as HostSummary | null;

    if (created) {
      setCredentials({
        heading: `Credentials for ${created.name}`,
        username: created.displayUsername,
        password: submittedPassword,
      });
      setName("");
      setUsername("");
      setEmail("");
      setPassword(generateHostPassword());
      setStatusMessage("Host created.");
    }
  }

  async function copyCredentials() {
    if (!credentials) return;
    const text = `Username: ${credentials.username}\nPassword: ${credentials.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setStatusMessage("Credentials copied.");
    } catch {
      setStatusMessage(
        "Clipboard access is unavailable. Copy the credentials shown on screen.",
      );
    }
  }

  function openResetForm(hostId: string) {
    setRemoveTargetId(null);
    setResetTargetId(hostId);
    setResetPassword(generateHostPassword());
  }

  async function handleResetPassword(
    event: React.FormEvent<HTMLFormElement>,
    host: HostSummary,
  ) {
    event.preventDefault();
    const submittedPassword = resetPassword;
    const result = await postHostAction({
      action: "reset-password",
      hostId: host.id,
      password: submittedPassword,
    });
    if (result) {
      setCredentials({
        heading: `New credentials for ${host.name}`,
        username: host.displayUsername,
        password: submittedPassword,
      });
      setResetTargetId(null);
      setResetPassword("");
      setStatusMessage("Password reset.");
    }
  }

  async function handleRemoveHost(hostId: string) {
    const result = await postHostAction({
      action: "remove",
      hostId,
    });
    if (result) {
      setRemoveTargetId(null);
      setStatusMessage("Host removed.");
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-dashboard flex-col gap-gutter-xl px-page-margin py-gutter-xl md:py-section">
      <header className="flex flex-wrap items-start justify-between gap-gutter-md border-b border-outline-variant pb-gutter-lg">
        <div className="flex flex-col gap-gutter-sm">
          <p className="font-mono text-mono-sm text-on-surface-variant">
            December 31, 2026 · Panama
          </p>
          <h1
            className={`${headingPlate} font-display text-headline-lg-mobile md:text-headline-lg`}
          >
            Manage hosts
          </h1>
        </div>
        <div className="flex flex-wrap items-start gap-gutter-sm">
          <Link href="/host" className={buttonSecondary}>
            Back to invitations
          </Link>
          <SignOutButton />
        </div>
      </header>

      <section className={`${card} flex flex-col gap-gutter-lg p-gutter-lg`}>
        <h2 className="font-headline text-headline-md text-on-surface">
          Add a host
        </h2>
        <form
          onSubmit={handleCreateHost}
          className="grid gap-gutter-md md:grid-cols-2"
        >
          <Field className={fieldLabel}>
            <FieldLabel>Name</FieldLabel>
            <Input
              className={fieldInput}
              value={name}
              onValueChange={setName}
              required
              disabled={busy}
              placeholder="Elena Rivera"
            />
          </Field>
          <Field className={fieldLabel}>
            <FieldLabel>Username</FieldLabel>
            <Input
              className={fieldInput}
              value={username}
              onValueChange={setUsername}
              required
              disabled={busy}
              autoComplete="off"
              placeholder="elena.rivera"
            />
          </Field>
          <Field className={fieldLabel}>
            <FieldLabel>Email</FieldLabel>
            <Input
              className={fieldInput}
              type="email"
              value={email}
              onValueChange={setEmail}
              required
              disabled={busy}
              autoComplete="off"
              placeholder="elena@example.com"
            />
          </Field>
          <div className="flex flex-wrap items-end gap-gutter-sm">
            <Field className={`${fieldLabel} min-w-0 flex-1`}>
              <FieldLabel>Password</FieldLabel>
              <Input
                className={`${fieldInput} font-mono text-mono-sm`}
                value={password}
                onValueChange={setPassword}
                required
                minLength={MIN_HOST_PASSWORD_LENGTH}
                disabled={busy}
                autoComplete="new-password"
              />
            </Field>
            <Button
              type="button"
              className={buttonSecondary}
              disabled={busy}
              onClick={() => setPassword(generateHostPassword())}
            >
              Generate
            </Button>
          </div>
          <div className="md:col-span-2">
            <Button type="submit" className={buttonPrimary} disabled={busy}>
              Create host
            </Button>
          </div>
        </form>
      </section>

      {errorMessage && (
        <p role="alert" className={alertMessage}>
          {errorMessage}
        </p>
      )}

      {statusMessage && (
        <p
          className="w-max max-w-full rounded border border-outline bg-surface-container px-gutter-md py-gutter-sm font-body text-body-md text-on-surface"
          role="status"
        >
          {statusMessage}
        </p>
      )}

      {credentials && (
        <section
          aria-label="One-time credentials"
          className={`${card} flex flex-col gap-gutter-md border-primary bg-surface-container p-gutter-lg`}
        >
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-sm text-on-surface">
              {credentials.heading}
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              Copy and share these credentials now. The password will not be
              shown again.
            </p>
          </div>
          <dl className="grid gap-gutter-sm rounded border border-outline-variant bg-surface-container-lowest p-gutter-md font-mono text-mono-sm text-on-surface">
            <div className="flex flex-wrap gap-gutter-sm">
              <dt className="text-on-surface-variant">Username:</dt>
              <dd className="break-all">{credentials.username}</dd>
            </div>
            <div className="flex flex-wrap gap-gutter-sm">
              <dt className="text-on-surface-variant">Password:</dt>
              <dd className="break-all">{credentials.password}</dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-gutter-sm">
            <Button
              type="button"
              className={buttonPrimary}
              onClick={copyCredentials}
            >
              Copy credentials
            </Button>
            <Button
              type="button"
              className={buttonQuiet}
              onClick={() => setCredentials(null)}
            >
              Dismiss
            </Button>
          </div>
        </section>
      )}

      <section className="flex flex-col gap-gutter-md" aria-label="Hosts">
        <h2 className="flex items-baseline gap-gutter-sm font-headline text-headline-md text-on-surface">
          Hosts{" "}
          <span className="font-mono text-mono-md text-on-surface-variant">
            {hosts.length}
          </span>
        </h2>

        {hosts.map((host) => {
          const isCurrent = host.id === currentHostId;
          const isResetting = resetTargetId === host.id;
          const isRemoving = removeTargetId === host.id;
          return (
            <article
              key={host.id}
              className={`host-card ${card} flex flex-col gap-gutter-md p-gutter-lg`}
            >
              <header className="flex flex-wrap items-start justify-between gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <h3 className="font-headline text-headline-sm text-on-surface">
                      {host.name}
                    </h3>
                    {isCurrent && (
                      <span className={badge("neutral")}>You</span>
                    )}
                  </div>
                  <p className="flex flex-wrap items-center gap-gutter-sm font-body text-body-md text-on-surface-variant">
                    <span className="font-mono text-mono-sm text-on-surface">
                      {host.displayUsername}
                    </span>
                    <span>·</span>
                    <span>{host.email}</span>
                    <span>·</span>
                    <span className="tabular-nums">
                      Added {formatCreatedDate(host.createdAt)}
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-gutter-sm">
                  <Button
                    type="button"
                    className={buttonSecondary}
                    disabled={busy || isResetting}
                    onClick={() => openResetForm(host.id)}
                  >
                    Reset password
                  </Button>
                  {!isCurrent && (
                    <Button
                      type="button"
                      className={buttonSecondary}
                      disabled={busy || isRemoving}
                      onClick={() => {
                        setResetTargetId(null);
                        setRemoveTargetId(host.id);
                      }}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              </header>

              {isResetting && (
                <form
                  onSubmit={(event) => handleResetPassword(event, host)}
                  className="flex flex-col gap-gutter-md border-t border-outline-variant pt-gutter-md"
                >
                  <div className="flex flex-wrap items-end gap-gutter-sm">
                    <Field className={`${fieldLabel} min-w-60 flex-1`}>
                      <FieldLabel>New password</FieldLabel>
                      <Input
                        className={`${fieldInput} font-mono text-mono-sm`}
                        value={resetPassword}
                        onValueChange={setResetPassword}
                        required
                        minLength={MIN_HOST_PASSWORD_LENGTH}
                        disabled={busy}
                        autoComplete="new-password"
                      />
                    </Field>
                    <Button
                      type="button"
                      className={buttonSecondary}
                      disabled={busy}
                      onClick={() => setResetPassword(generateHostPassword())}
                    >
                      Generate
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-gutter-sm">
                    <Button
                      type="submit"
                      className={buttonPrimary}
                      disabled={busy}
                    >
                      Save password
                    </Button>
                    <Button
                      type="button"
                      className={buttonSecondary}
                      disabled={busy}
                      onClick={() => setResetTargetId(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              )}

              {isRemoving && !isCurrent && (
                <div className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md">
                  <p className="font-body text-body-md text-on-surface">
                    Remove {host.name}? Their active sessions will end
                    immediately.
                  </p>
                  <div className="flex flex-wrap gap-gutter-sm">
                    <Button
                      type="button"
                      className={buttonPrimary}
                      disabled={busy}
                      onClick={() => handleRemoveHost(host.id)}
                    >
                      Confirm remove
                    </Button>
                    <Button
                      type="button"
                      className={buttonSecondary}
                      disabled={busy}
                      onClick={() => setRemoveTargetId(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </section>
    </main>
  );
}
