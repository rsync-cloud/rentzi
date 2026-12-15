type FontSpec = {
  className: string;
  variable: string;
  style: { fontFamily: string };
};

function createFont(variable: string, fontFamily: string): FontSpec {
  const token = variable.replace(/^--/, "");
  return {
    className: `font-${token}`,
    variable,
    style: { fontFamily },
  };
}

export const fraunces = createFont(
  "--font-fraunces",
  '"Outfit", ui-sans-serif, system-ui, -apple-system, sans-serif',
);

export const instrumentSans = createFont(
  "--font-instrument-sans",
  '"Plus Jakarta Sans", ui-sans-serif, system-ui, -apple-system, sans-serif',
);

export const jetbrainsMono = createFont(
  "--font-jetbrains-mono",
  '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
);
