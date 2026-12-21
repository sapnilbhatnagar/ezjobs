const names = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });

/** Some employer feeds end a place with a bare country code: "Lyon, fr". Show "Lyon, France".
 * Only lowercase codes change. "Austin, TX" is a state and stays as written. */
export const placeName = (label: string) =>
  label.replace(/, ([a-z]{2})(?=$|;)/g, (whole, code: string) => {
    const name = names.of(code.toUpperCase());
    return name ? ", " + name : whole;
  });
