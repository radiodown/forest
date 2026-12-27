import { memo, useEffect, useState } from 'react'

// A component that is loaded when it is first shown, with `loading` in its
// place until then. React.lazy and Suspense would do the same, but once they
// show a loading sign, they keep it for 300 ms even if the code is there.
// While it is `hidden`, it neither starts nor hears of any change, so that a
// view behind another tab takes no time. It catches up when it is shown again.
// `asleep` is the exception: it tells a hidden view to give back its memory.
export function lazyView(load) {
  let loaded
  function LazyView({ loading, ...props }) {
    const { hidden } = props
    const [View, setView] = useState(() => hidden ? undefined : loaded)
    const [error, setError] = useState(null)
    useEffect(() => {
      if (hidden) return
      let left = false
      load().then(module => {
        loaded = module.default
        if (!left) setView(() => loaded)
      }, setError)
      return () => { left = true }
    }, [hidden])
    if (error) throw error
    if (View) return <View {...props} />
    return hidden ? null : loading
  }
  return memo(LazyView, (before, after) => before.hidden && after.hidden && before.asleep === after.asleep)
}
