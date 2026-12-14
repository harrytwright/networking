import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { Renderer } from 'typedoc'

const MARKDOWN_DIRECTORY = 'llms'
const UNGROUPED = 'Docs'
const EXCLUDED_GROUPS = new Set(['Releases'])

const FRONTMATTER = /^---\n([\s\S]*?)\n---\n*/
const INCLUDE_CODE = /^\{@includeCode\s+(\S+?)#(\S+?)\}$/gm
const RELATIVE_MARKDOWN_LINK = /\]\((\.{1,2}\/[^)#\s]+\.md)(#[^)\s]*)?\)/g
const FIRST_PARAGRAPH = /^(?!```)(?![#!>\-|\s])[^\n]+(?:\n(?!\n)[^\n]+)*/m

function parseDocument (source) {
  const frontmatter = Object.fromEntries(
    (source.match(FRONTMATTER)?.[1] ?? '')
      .split('\n')
      .map((line) => line.match(/^(\w+):\s*(.*)$/))
      .filter(Boolean)
      .map(([, key, value]) => [key, value])
  )

  return { frontmatter, body: source.replace(FRONTMATTER, '') }
}

async function readRegion (file, region) {
  const lines = (await readFile(file, 'utf8')).split('\n')
  const start = lines.findIndex((line) => line.trim() === `// #region ${region}`)
  const end = lines.findIndex((line) => line.trim() === `// #endregion ${region}`)

  if (start === -1 || end === -1) {
    throw new Error(`Region "${region}" was not found in ${file}`)
  }

  return lines.slice(start + 1, end).join('\n')
}

async function inlineIncludedCode (body, documentPath) {
  const includes = [...body.matchAll(INCLUDE_CODE)]
  const blocks = await Promise.all(includes.map(async ([, file, region]) => {
    const code = await readRegion(path.resolve(path.dirname(documentPath), file), region)
    return '```typescript\n' + code + '\n```'
  }))

  return includes.reduce((text, [tag], index) => text.replace(tag, () => blocks[index]), body)
}

function linkToMarkdownCopies (body, documentPath, urlByPath) {
  return body.replace(RELATIVE_MARKDOWN_LINK, (link, target, anchor = '') => {
    const url = urlByPath.get(path.resolve(path.dirname(documentPath), target))
    return url == null ? link : `](${url}${anchor})`
  })
}

function summarise (readme) {
  const paragraph = readme.replace(/^#[^\n]*\n/, '').match(FIRST_PARAGRAPH)?.[0] ?? ''
  return paragraph.replace(/\s*\n\s*/g, ' ').trim()
}

async function writeLlmsFiles (app, event) {
  const baseUrl = app.options.getValue('hostedBaseUrl').replace(/\/?$/, '/')
  const groupOrder = app.options.getValue('groupOrder')
  const outputDirectory = event.outputDirectory

  const documents = await Promise.all(app.options.getValue('projectDocuments').map(async (file) => {
    const documentPath = path.resolve(file)
    const { frontmatter, body } = parseDocument(await readFile(documentPath, 'utf8'))
    const fileName = path.basename(documentPath)

    return {
      documentPath,
      body,
      fileName,
      title: frontmatter.title ?? path.basename(fileName, '.md'),
      group: frontmatter.group ?? UNGROUPED,
      url: `${baseUrl}${MARKDOWN_DIRECTORY}/${fileName}`
    }
  }))

  const included = documents.filter((document) => !EXCLUDED_GROUPS.has(document.group))

  const duplicate = included.find((document, index) =>
    included.findIndex((other) => other.fileName === document.fileName) !== index)
  if (duplicate != null) {
    throw new Error(`Two documents are named ${duplicate.fileName}; llms.txt needs unique file names`)
  }

  const urlByPath = new Map(included.map((document) => [document.documentPath, document.url]))

  const pages = await Promise.all(included.map(async (document) => {
    const withCode = await inlineIncludedCode(document.body, document.documentPath)
    const markdown = linkToMarkdownCopies(withCode, document.documentPath, urlByPath)
    return { ...document, markdown: `# ${document.title}\n\n${markdown.trim()}\n` }
  }))

  const readme = await readFile(path.resolve(app.options.getValue('readme')), 'utf8')
  const name = app.options.getValue('name')

  const groups = [...new Set(pages.map((page) => page.group))].sort((a, b) => {
    const position = (group) => {
      const index = groupOrder.indexOf(group)
      return index === -1 ? groupOrder.indexOf('*') : index
    }
    return position(a) - position(b)
  })

  const index = [
      `# ${name}`,
      `> ${summarise(readme)}`,
      ...groups.map((group) => [
        `## ${group}`,
        pages.filter((page) => page.group === group).map((page) => `- [${page.title}](${page.url})`).join('\n')
      ].join('\n\n')),
      [
        '## Optional',
        [
          `- [API reference](${baseUrl}modules.html)`,
          `- [Changelog](${baseUrl}documents/Changelog.html)`,
          `- [Everything in one file](${baseUrl}llms-full.txt)`
        ].join('\n')
      ].join('\n\n')
  ].join('\n\n') + '\n'

  const everything = [readme.trim(), ...pages.map((page) => page.markdown.trim())].join('\n\n---\n\n') + '\n'

  await mkdir(path.join(outputDirectory, MARKDOWN_DIRECTORY), { recursive: true })
  await Promise.all([
    writeFile(path.join(outputDirectory, 'llms.txt'), index),
    writeFile(path.join(outputDirectory, 'llms-full.txt'), everything),
    ...pages.map((page) => writeFile(path.join(outputDirectory, MARKDOWN_DIRECTORY, page.fileName), page.markdown))
  ])

  app.logger.info(`llms.txt generated with ${pages.length} documents`)
}

export function load (app) {
  app.renderer.on(Renderer.EVENT_BEGIN, () => {
    app.renderer.postRenderAsyncJobs.push((event) => writeLlmsFiles(app, event))
  })
}
