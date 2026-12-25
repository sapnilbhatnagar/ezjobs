/** Bing's own figures for one day. */
export type BingDay = {
  date: string; held?: number; opened?: number; links?: number; shown?: number; clicks?: number;
  errors?: number; robots?: number; http4xx?: number; http5xx?: number;
};
