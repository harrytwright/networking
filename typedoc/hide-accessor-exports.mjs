import { Converter, ReflectionKind } from 'typedoc'

export function load (app) {
  // The missing-exports symbol filter omits accessors.
  app.converter.on(Converter.EVENT_RESOLVE_BEGIN, ({ project }) => {
    const projectAccessors = project.getChildrenByKind(ReflectionKind.Accessor)
    for (const accessor of projectAccessors) {
      project.removeReflection(accessor)
    }
  })
}
