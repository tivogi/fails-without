/** Builds elements. Text always goes in as text, so nothing that comes from a repository is read as HTML. */
type Child = Node | string | false | undefined
type Props = Record<string, string | boolean | ((event: Event) => void) | undefined>

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag)
  for (const [name, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue
    if (typeof value === 'function') element.addEventListener(name, value)
    else element.setAttribute(name, value === true ? '' : value)
  }
  element.append(...children.filter((c): c is Node | string => c !== false && c !== undefined && c !== ''))
  return element
}
