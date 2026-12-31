export const examples = [
  [
    "Website",
    "The art of typography",
    "A practical guide to typography. Create hierarchy with scale, weight and white space. Keep lines between 45 and 75 characters and test your type on small screens.",
    "https://practicaltypography.com/",
    "type",
  ],
  [
    "Image",
    "Alpine color study",
    "Mountain silhouettes in lavender, peach and cobalt blue. Inspiration for a sunset travel poster.",
    "",
    "mountain",
  ],
  [
    "PDF",
    "Attention Is All You Need",
    "Research notes on the Transformer architecture. Self-attention connects tokens in parallel, replacing recurrent neural networks.",
    "https://arxiv.org/pdf/1706.03762",
    "paper",
  ],
  [
    "Note",
    "Ideas for the next sprint",
    "Sketch the command menu. Test keyboard navigation. Interview five people about how they organize bookmarks.",
    "",
    "note",
  ],
  [
    "Website",
    "A guide to CSS Grid",
    "Responsive web design with CSS grid, columns, rows and flexible layouts.",
    "https://css-tricks.com/snippets/css/complete-guide-grid/",
    "grid",
  ],
  [
    "Image",
    "Orbital forms",
    "An abstract study of concentric rings, curves and geometry in warm orange.",
    "",
    "orbit",
  ],
].map(([type, title, body, url, art], i) => ({
  type,
  title,
  body,
  url,
  art,
  id: "example" + i,
  star: i === 1,
  time: Date.now() - [12, 95, 250, 1470, 3000, 8000][i] * 60000,
}));
export function poster(art) {
  if (art === "mountain")
    return (
      '<svg viewBox="0 0 400 170" preserveAspectRatio="xMidYMid slice"><circle cx="268" cy="63" r="27" fill="#fff4d9"/>' +
      ["#aaa0cf", "#7475b6", "#464a92", "#24295f"]
        .map(
          (c, j) =>
            '<path fill="' +
            c +
            '" d="M0 180 ' +
            Array.from(
              { length: 201 },
              (_, i) =>
                "L" +
                i * 2 +
                " " +
                (80 +
                  j * 22 +
                  17 * Math.sin(i * 0.044 + j * 4) +
                  6 * Math.cos(i * 0.15 + j) +
                  2 * Math.sin(i * 2.2) +
                  4 * Math.cos(i * 0.33)),
            ).join(" ") +
            'V180Z"/>',
        )
        .join("") +
      "</svg>"
    );
  return {
    type: "<em>Aa</em><span>Typography<br>in practice.</span>",
    paper:
      "<article>Attention Is All You Need<hr>Vaswani et al. &nbsp; · &nbsp; Google Research<br><br><b>Abstract</b><div></div></article>",
    note: "<em>✳</em> Sprint ideas",
    grid: "<b>CSS<br>Grid.</b>",
    orbit: "<i></i>",
  }[art];
}
