/** Keep Phase I reference captures and bake files immutable during refinement. */
export function prototypeArtifactEndpoint(connected = false) {
  return `/dev/archive-repository/artifact?${connected ? 'dataset=connected-v2&' : ''}name=`;
}
