import { IdentityMap } from './IdentityMap';
import { KafkaDelivery } from './KafkaDelivery';
import './HomeDashboard.css';

export function HomeDashboard() {
  return (
    <>
      <section className="container home-dashboard" aria-labelledby="dashboard-title">
        <KafkaDelivery />
      </section>
      <IdentityMap />
    </>
  );
}
