import { Color } from 'three';
import { Box, Interactable, Face, useTexture, type LookProps } from '../../game/parts';
import { drawnTexture, FONT } from '../../game/textures';
import { doorFinish, paints } from './finish';

function DoorPlate({ route }: Pick<LookProps['p']['widget'], 'route'>) {
  const arrow = !route?.direction ? '' : route.direction > 0 ? '↑ ' : '↓ ';
  const label = arrow + (route?.label ?? 'Shut');
  const tex = useTexture(() => drawnTexture(448, 96, label, ctx => {
    ctx.fillStyle = '#53381e';
    ctx.fillRect(0,0,448,96);
    ctx.fillStyle = '#eed393';
    ctx.fillRect(4,4,440,88);
    ctx.fillStyle = '#34241c';
    ctx.font = 'bold 52px ' + FONT;
    ctx.textAlign = 'center';
    const chars = Array.from(label);
    while (chars.length && ctx.measureText(chars.join('') + '…').width > 398) chars.pop();
    ctx.fillText(ctx.measureText(label).width <= 398 ? label : chars.join('') + '…',224,66);
  }, .448), [label]);
  return <Face size={[.448,.096]} at={[0,.56,.093]} map={tex}/>;
}

export default function Door({ p, style }: LookProps) {
  const look = doorFinish(p.widget.look, style.base);
  const steel = look === 'steel', twin = look === 'double', glass = look === 'glazed';
  const leaf = steel ? '#53636a' : glass ? '#e2d3b5' : twin ? '#253e48'
    : look === 'painted' ? p.widget.doorColour ?? paints.Pine : '#935736';
  const shade = (v:number) => '#' + new Color(leaf).multiplyScalar(v).getHexString();
  const edge = shade(.48), light = shade(1.48);
  const metal = steel ? '#ccd2cf' : '#e5b462';
  const trim = twin ? metal : light;
  const panel = (x:number,y:number,w:number,h:number) => <group key={x+','+y}>
    <Box at={[x,y,.052]} size={[w,h,.014]} color={edge}/>
    <Box at={[x,y,.063]} size={[w-.022,h-.022,.014]} color={trim}/>
    <Box at={[x,y,.072]} size={[w-.05,h-.05,.012]} color={shade(.78)}/>
  </group>;
  return <Interactable p={p}>
    <Box at={[0,0,.014]} size={[1.2,2.3,.028]} color={edge}/>
    {[-1,1].map(s => <group key={s}>
      <Box at={[s*.55,0,.041]} size={[.1,2.3,.056]} color={leaf}/>
      <Box at={[s*.577,0,.078]} size={[.023,2.3,.026]} color={light}/>
      <Box at={[s*.51,-.05,.072]} size={[.018,2.2,.02]} color={trim}/>
    </group>)}
    <Box at={[0,1.1,.041]} size={[1, .1,.056]} color={leaf}/>
    <Box at={[0,1.127,.078]} size={[1.13,.023,.026]} color={light}/>
    <Box at={[0,1.06,.072]} size={[1,.018,.02]} color={trim}/>
    <Box at={[0,-1.13,.06]} size={[1,.04,.12]} color={metal}/>
    <Box at={[0,-.03,.036]} size={[.98,2.14,.02]} color={leaf}/>
    {twin && <Box at={[0,-.03,.05]} size={[.014,2.14,.01]} color="#141819"/>}
    {glass ? <>
      {[-1,1].map(s => [.817,.211,-.31].map((y,i) =>
        <Box key={s+','+i} at={[s*.208,y,.055]} size={[.385,[.28,.45,.52][i]!,.018]}
          color={['#acced0','#85acb5','#63889a'][i]!}/>))}
      {panel(0,-.83,.82,.34)}
    </> : steel ? <>
      <Box at={[-.26,.44,.052]} size={[.19,.96,.012]} color={edge}/>
      <Box at={[-.26,.44,.063]} size={[.14,.91,.012]} color="#9abec6"/>
      {[0,1,2,3].map(i => <Box key={i} at={[0,-.85+i*.06,.055]} size={[.58,.025,.02]} color={edge}/>)}
    </> : look === 'painted' ? <>
      {panel(0,.818,.82,.29)}{panel(0,.14,.82,.54)}{panel(0,-.65,.82,.69)}
    </> : [-1,1].map(s => <group key={s}>
      {panel(s*.228,.45,.36,1.02)}{panel(s*.228,-.63,.36,.73)}
    </group>)}
    {(twin ? [-1,1] : [1]).map(s => {
      const x = twin ? s*.065 : .405;
      return <group key={s}>
        <Box at={[x,-.17,.085]} size={[.05,.18,.025]} color={edge}/>
        <Box at={[x,-.14,.112]} size={[.033,.033,.055]} color={metal}/>
        <Box at={[x+(twin?s:-1)*.045,-.14,.14]} size={[.13,.025,.028]} color={metal}/>
        <Box at={[x,-.215,.1]} size={[.014,.028,.009]} color={metal}/>
      </group>;
    })}
    <DoorPlate route={p.widget.route}/>
  </Interactable>;
}
