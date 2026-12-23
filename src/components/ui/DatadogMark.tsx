import dark from '../../assets/brands/datadog-3d-dark.webp';
import light from '../../assets/brands/datadog-3d-light.webp';
import './DatadogMark.css';

/** The Datadog logo in 3D, in the version for the current theme. Decorative: the name is always next to it. */
export function DatadogMark() {
  return (
    <>
      <img className="datadog-3d" data-for="dark" src={dark} alt="" draggable={false} />
      <img className="datadog-3d" data-for="light" src={light} alt="" draggable={false} />
    </>
  );
}
