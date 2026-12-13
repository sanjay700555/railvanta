import TrainSearch from "../Components/TrainSearch";

function Home() {
    return (
        <main className="hero">
            <h1>Welcome to Railvanta</h1>

            <p>
                Book your train journey with ease.
                Explore routes, check availability
                and manage your bookings.

            </p>
            <TrainSearch />
        </main>
    );
}

export default Home;    