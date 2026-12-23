import styles from "./PanelBackdrop.module.scss";

const WAVELENGTH = 500;
const wave = (base: number, height: number, shift: number) => {
  let path = "";
  for (let x = -WAVELENGTH; x <= 1000 + WAVELENGTH; x += 20) {
    const y = base + height * Math.sin(((x + shift) / WAVELENGTH) * Math.PI * 2);
    path += `${path ? "L" : "M"}${x} ${y.toFixed(1)}`;
  }

  return path;
};

const streams = Array.from({ length: 14 }, (_, index) => wave(250 + index * 9, 46 - index * 1.6, index * 17));

const mesh = Array.from({ length: 7 }, (_, row) =>
  Array.from({ length: 101 }, (_, column) => {
    const x = -WAVELENGTH + column * 20;
    const y = 232 + row * 13 + 40 * Math.sin(((x + row * 28) / WAVELENGTH) * Math.PI * 2);

    return { x, y: Number(y.toFixed(1)) };
  })
).flat();

const PanelBackdrop = () => (
  <div className={styles["panel-backdrop"]} aria-hidden="true">
    <svg className={styles["panel-backdrop__streams"]} viewBox="0 0 1000 400" preserveAspectRatio="xMidYMax slice">
      <g className={styles["panel-backdrop__drift"]}> {mesh.map(({ x, y }, index) => (<circle key={index} cx={x} cy={y} r="1.3" />))} {streams.map((path, index) => (<path key={path} className={index === 5 ? styles.warm : index % 4 === 0 ? styles.bright : undefined} d={path}/>))}
      </g>
    </svg>
  </div>
);

export default PanelBackdrop;
