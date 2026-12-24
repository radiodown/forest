import { useResource } from '../useResource.js'
import SiteViewer from './SiteViewer.jsx'
import { useSiteLayers } from './SiteLayers.jsx'

const sheets = import.meta.glob('./cad/{B1,B2,G}.json', {
  eager:true, import:'default', query:'?url&no-inline',
})

export default function SiteWorkspace(props) {
  const { data, error, retry } = useResource(sheets['./cad/'+props.site.floor+'.json'])
  const layers = useSiteLayers()
  return <SiteViewer {...props} layers={layers} cad={data} error={error} retry={retry}/>
}
