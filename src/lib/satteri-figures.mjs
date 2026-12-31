import { defineHastPlugin } from "satteri";

function captionText(img) {
  const alt = typeof img.properties?.alt === "string" ? img.properties.alt.trim() : "";
  const title = typeof img.properties?.title === "string" ? img.properties.title.trim() : "";
  return alt || title || "captura";
}

function figureNode(img, index, eager) {
  const number = String(index).padStart(2, "0");
  const description = captionText(img);
  const image = {
    ...img,
    properties: {
      ...img.properties,
      loading: eager ? "eager" : "lazy",
      decoding: "async",
    },
  };

  return {
    type: "element",
    tagName: "figure",
    properties: { className: ["post-figure"] },
    children: [
      image,
      {
        type: "element",
        tagName: "figcaption",
        properties: { className: ["fig-caption"] },
        children: [
          {
            type: "element",
            tagName: "span",
            properties: { className: ["fig-num"] },
            children: [{ type: "text", value: `fig. ${number}` }],
          },
          { type: "text", value: ` — ${description}` },
        ],
      },
    ],
  };
}

function soleImage(node) {
  if (node.tagName !== "p" || !Array.isArray(node.children)) return null;
  const elements = node.children.filter(
    (child) => !(child.type === "text" && child.value.trim() === ""),
  );
  if (elements.length === 1 && elements[0].type === "element" && elements[0].tagName === "img") {
    return elements[0];
  }
  return null;
}

export function satteriFigures() {
  return (ctx) => {
    const frontmatter = ctx.data?.astro?.frontmatter ?? {};
    let index = frontmatter.cover ? 1 : 0;
    const firstBodyImageEager = !frontmatter.cover;

    return defineHastPlugin({
      name: "satteri-figures",
      element: {
        filter: ["p", "img"],
        visit(node, visitor) {
          if (node.tagName === "p") {
            const img = soleImage(node);
            if (!img) return;
            index += 1;
            visitor.replaceNode(node, figureNode(img, index, firstBodyImageEager && index === 1));
            return;
          }

          if (node.tagName === "img") {
            const parent = visitor.parent(node);
            if (parent && "tagName" in parent && (parent.tagName === "p" || parent.tagName === "figure")) {
              return;
            }
            index += 1;
            visitor.replaceNode(node, figureNode(node, index, firstBodyImageEager && index === 1));
          }
        },
      },
    });
  };
}
