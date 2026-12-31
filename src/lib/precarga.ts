import { pode3D } from '../components/Vista3D'

/** Os jogos 3D e os modelos vêm logo no início, para a festa não depender da internet a meio da noite. */
const PARTES: (() => Promise<unknown>)[] = [
  () => import('../corrida3d/cena'),
  () => import('../corrida3d/cavalo').then(m => m.modelos()),
  () => import('../mini3d'),
  () => import('../mini3d/pessoa').then(m => m.pecas()),
  () => import('../mini3d/braco').then(m => m.prepararBraco()),
  () => import('../mini3d/corda'),
  () => import('../mini3d/ponte'),
  () => import('../mini3d/luz'),
  () => import('../mini3d/bomba'),
  () => import('../mini3d/cadeiras'),
  () => import('../mini3d/laser'),
  () => import('../mini3d/chao'),
  () => import('../mini3d/roda'),
  () => import('../mini3d/festa'),
  () => import('../mini3d/combate'),
  () => import('../mini3d/podio'),
  () => import('../mini3d/demo'),
  () => import('../mini3d/montra'),
  () => import('../mini3d/estudio'),
  () => import('../mini3d/capa'),
  () => import('../mini3d/provador'),
]

/** Uma parte de cada vez, para não atrapalhar; as que falharem repetem-se. Devolve como parar. */
export function precarregar3D(): () => void {
  if (!pode3D()) return () => {}
  let id: ReturnType<typeof setTimeout>, parou = false, faltam = PARTES
  const volta = async () => {
    const falharam: typeof PARTES = []
    for (const p of faltam) { if (parou) return; await p().catch(() => falharam.push(p)) }
    faltam = falharam
    if (faltam.length && !parou) id = setTimeout(volta, 20_000)
  }
  id = setTimeout(volta, 3000)
  return () => { parou = true; clearTimeout(id) }
}
