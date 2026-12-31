const words = (s) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
const stop = new Set(
  words(
    "a the i me my show that about from on in at find read saw saved with for of it an and to",
  ),
);
export function rank(items, query, vector, now = new Date()) {
  const today = new Date(now).setHours(0, 0, 0, 0);
  const day = (n) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - n).getTime();
  let start = 0,
    end = Infinity,
    type;
  const terms = words(
    query
      .replace(/\b(today|yesterday|last week|last month)\b/gi, (m) => {
        switch (m.toLowerCase()) {
          case "today":
            start = today;
            break;
          case "yesterday":
            start = day(1);
            end = today;
            break;
          case "last week":
            start = day(7);
            end = today;
            break;
          default:
            start = day(30);
            end = today;
        }
        return "";
      })
      .replace(
        /\b(pdfs?|screenshots?|notes?|websites?|pages?|images?)\b/gi,
        (m) => {
          type = /pdf/i.test(m)
            ? "PDF"
            : /screen|image/i.test(m)
              ? "Image"
              : /note/i.test(m)
                ? "Note"
                : "Website";
          return "";
        },
      ),
  ).filter((w) => !stop.has(w));
  return items
    .filter(
      (x) => x.time >= start && x.time < end && (!type || x.type === type),
    )
    .map((x) => {
      const title = x.title.toLowerCase(),
        body = (x.body + " " + (x.url || "")).toLowerCase();
      const lexical = terms.reduce(
        (n, w) => n + (title.includes(w) ? 2 : body.includes(w) ? 1 : 0),
        0,
      );
      const similarity =
        vector && x.vector
          ? vector.reduce((n, v, i) => n + v * x.vector[i], 0)
          : 0;
      return {
        x,
        score: terms.length
          ? lexical + (similarity > 0.29 ? similarity * 2 : 0)
          : 1,
      };
    })
    .filter((r) => r.score)
    .sort((a, b) => b.score - a.score || b.x.time - a.x.time)
    .map((r) => r.x);
}
