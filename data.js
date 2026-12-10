async function loadVideos() {

    const response = await fetch("videos.json");

    if (!response.ok) {
        throw new Error("Could not load video data.");
    }

    return await response.json();

}


const STORAGE_KEY = "beyondTheFeedUserData";


function createDefaultUserData() {

    return {

        interactions: [],

        likedVideos: [],

        savedVideos: [],

        cooldowns: {},

        settings: {
            discoveryRatio: 30,
            controlMode: "manual"
        }

    };

}


function loadUserData() {

    const defaults = createDefaultUserData();

    try {

        const savedData =
            localStorage.getItem(STORAGE_KEY);

        if (savedData) {

            const data = JSON.parse(savedData);

            return {
                ...defaults,
                ...data,

                settings: {
                    ...defaults.settings,
                    ...data.settings
                }
            };

        }

    } catch (error) {

        console.error(
            "Could not load user data.",
            error
        );

    }

    return defaults;

}


function saveUserData(userData) {

    try {

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(userData)
        );

    } catch (error) {

        console.error(
            "Could not save user data.",
            error
        );

    }

}


function resetUserData() {

    localStorage.removeItem(STORAGE_KEY);

}
