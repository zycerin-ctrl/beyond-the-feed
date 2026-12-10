const discoverySlider =
    document.getElementById("discovery-slider");

const discoveryValue =
    document.getElementById("discovery-value");

const familiarValue =
    document.getElementById("familiar-value");

const videoContainer =
    document.getElementById("video-container");

const interestContainer =
    document.getElementById("interest-container");

const savedContainer =
    document.getElementById("saved-container");

const controlMode =
    document.getElementById("control-mode");

const navButtons =
    document.querySelectorAll(".nav-button");

const pages =
    document.querySelectorAll(".page");


let allVideos = [];

let userData = loadUserData();

let currentPage = "discover-page";


function updateDiscoveryBalance() {

    const discovery = Number(discoverySlider.value);

    familiarValue.textContent = 100 - discovery;

    discoveryValue.textContent = discovery;

    userData.settings.discoveryRatio = discovery;

    saveUserData(userData);

}


function recordInteraction(video, type) {

    const interaction = {

        videoId: video.id,

        category: video.category,

        type: type,

        timestamp: Date.now()

    };

    userData.interactions.push(interaction);

    saveUserData(userData);

    console.log("Interaction recorded:", interaction);

}


function createTextElement(tag, text, className) {

    const element = document.createElement(tag);

    element.textContent = text;

    if (className) {
        element.className = className;
    }

    return element;

}


function createButton(text, action) {

    const button = document.createElement("button");

    button.textContent = text;

    button.className = "action-button";

    button.addEventListener("click", action);

    return button;

}


function formatDuration(seconds) {

    if (seconds === null || seconds === undefined) {

        return "Duration unavailable";

    }

    if (seconds < 60) {

        return seconds + " sec";

    }

    return Math.floor(seconds / 60) + " min";

}


function updateToggleButton(
    button,
    active,
    activeText,
    inactiveText
) {

    button.textContent =
        active ? activeText : inactiveText;

    button.classList.toggle("active", active);

    button.setAttribute(
        "aria-pressed",
        String(active)
    );

}



function toggleLike(video, button) {

    if (userData.likedVideos.includes(video.id)) {

        userData.likedVideos =
            userData.likedVideos.filter(function(id) {

                return id !== video.id;

            });

        recordInteraction(video, "unlike");

    } else {

        userData.likedVideos.push(video.id);

        recordInteraction(video, "like");

    }

    updateToggleButton(
        button,
        userData.likedVideos.includes(video.id),
        "Liked",
        "Like"
    );

}



function toggleSave(video, button) {

    if (userData.savedVideos.includes(video.id)) {

        userData.savedVideos =
            userData.savedVideos.filter(function(id) {

                return id !== video.id;

            });

        recordInteraction(video, "unsave");

    } else {

        userData.savedVideos.push(video.id);

        recordInteraction(video, "save");

    }

    updateToggleButton(
        button,
        userData.savedVideos.includes(video.id),
        "Saved",
        "Save"
    );

    if (currentPage === "saved-page") {

        displaySavedVideos();

    }

}



function recordExposure(card, video) {

    if (card.dataset.exposed !== "true") {

        card.dataset.exposed = "true";

        recordInteraction(video, "exposure");

        exposureObserver.unobserve(card);

    }

}


const exposureObserver = new IntersectionObserver(

    function(entries) {

        entries.forEach(function(entry) {

            if (
                currentPage === "discover-page" &&
                document.visibilityState === "visible" &&
                entry.isIntersecting &&
                entry.intersectionRatio >= 0.5
            ) {

                const video = allVideos.find(
                    function(item) {

                        return item.id ===
                            entry.target.dataset.videoId;

                    }
                );

                if (video) {

                    recordExposure(entry.target, video);

                }

            }

        });

    },

    {
        threshold: 0.5
    }

);


function createVideoCard(video, trackExposure) {

    const card = document.createElement("article");

    card.className = "video-card";

    card.dataset.videoId = video.id;


    const cover = createTextElement(
        "div",
        video.category,
        "video-cover"
    );


    const details = document.createElement("div");

    details.className = "video-details";

    const category = createTextElement(
        "p",
        video.category,
        "video-category"
    );

    const title = createTextElement(
        "h3",
        video.title
    );

    const creator = createTextElement(
        "p",
        video.creator,
        "video-creator"
    );

    const duration = createTextElement(
        "p",
        formatDuration(video.duration),
        "video-duration"
    );


    const watchLink = document.createElement("a");

    watchLink.className = "watch-link";

    watchLink.href = video.url || "#";

    watchLink.target = "_blank";

    watchLink.rel = "noopener noreferrer";

    watchLink.textContent =
        video.url ? "Watch video" : "Test interaction";


    watchLink.addEventListener("click", function(event) {

        if (!video.url) {

            event.preventDefault();

        }

        if (trackExposure) {

            recordExposure(card, video);

            recordInteraction(video, "click");

        } else {

            recordInteraction(video, "saved-click");

        }

    });


    const actions = document.createElement("div");

    actions.className = "video-actions";


    const likeButton = createButton(

        "Like",

        function() {

            toggleLike(video, likeButton);

        }

    );

    updateToggleButton(
        likeButton,
        userData.likedVideos.includes(video.id),
        "Liked",
        "Like"
    );


    const saveButton = createButton(

        "Save",

        function() {

            toggleSave(video, saveButton);

        }

    );

    updateToggleButton(
        saveButton,
        userData.savedVideos.includes(video.id),
        "Saved",
        "Save"
    );


    actions.appendChild(likeButton);

    actions.appendChild(saveButton);


    if (trackExposure) {

        const lessButton = createButton(

            "Pause category",

            function() {

                pauseCategory(video.category);

            }

        );

        actions.appendChild(lessButton);

    }


    details.appendChild(category);

    if (video.recommendationType) {

        const reason = createTextElement(

            "p",

            video.recommendationType,

            "recommendation-reason"

        );

        details.appendChild(reason);

    }

    details.appendChild(title);

    details.appendChild(creator);

    details.appendChild(duration);

    details.appendChild(watchLink);

    details.appendChild(actions);


    card.appendChild(cover);

    card.appendChild(details);

    return card;

}


function displayVideos(videos) {

    exposureObserver.disconnect();

    videoContainer.innerHTML = "";

    if (videos.length === 0) {

        videoContainer.textContent =
            "No matching videos. Try adjusting your " +
            "discovery ratio or resuming paused categories.";

        return;

    }

    videos.forEach(function(video) {

        const card = createVideoCard(video, true);

        videoContainer.appendChild(card);

        exposureObserver.observe(card);

    });

}


function updateAdaptiveStatus() {

    const base = userData.settings.discoveryRatio;

    const effective =
        getEffectiveDiscoveryRatio(userData);

    const status =
        document.getElementById("adaptive-status");

    if (userData.settings.controlMode === "manual") {

        status.textContent =
            "Manual mode: your discovery target is " +
            base + "%.";

    } else if (effective > base) {

        status.textContent =
            "Adaptive mode: discovery temporarily " +
            "increased from " + base + "% to " +
            effective + "% because recent exposure " +
            "is concentrated.";

    } else {

        status.textContent =
            "Adaptive mode: no adjustment needed. " +
            "Your discovery target is " + base + "%.";

    }

}


function refreshFeed() {

    updateAdaptiveStatus();

    const recommendations = generateRecommendations(

        allVideos,

        userData,

        10

    );

    displayVideos(recommendations);


    let familiar = 0;

    let related = 0;

    let distant = 0;

    let initial = 0;


    recommendations.forEach(function(video) {

        if (video.recommendationType === "Familiar") {

            familiar++;

        } else if (
            video.recommendationType === "Related Discovery"
        ) {

            related++;

        } else if (
            video.recommendationType === "Distant Discovery"
        ) {

            distant++;

        } else {

            initial++;

        }

    });


    const summary =
        document.getElementById("feed-summary");

    if (recommendations.length === 0) {

        summary.textContent = "No available recommendations.";

    } else if (initial > 0) {

        summary.textContent =
            "Initial discovery: explore content while " +
            "your active interest profile develops.";

    } else {

        summary.textContent =
            "Actual feed: " +
            familiar + " familiar · " +
            related + " related · " +
            distant + " distant.";

    }

}


function pauseCategory(category) {

    const confirmed = window.confirm(

        "Pause recommendations from " +
        category +
        " for 24 hours?"

    );

    if (!confirmed) {
        return;
    }

    userData.cooldowns[category] =
        Date.now() + DAY_MS;

    saveUserData(userData);

    if (currentPage === "discover-page") {

        refreshFeed();

    } else if (currentPage === "interests-page") {

        displayInterestProfile();

    }

}


function resumeCategory(category) {

    delete userData.cooldowns[category];

    saveUserData(userData);

    displayInterestProfile();

}


function createInterestBar(score, type) {

    const bar = document.createElement("div");

    bar.className = "interest-bar";

    const fill = document.createElement("div");

    fill.className = "interest-bar-fill " + type;

    const percentage =
        Math.max(0, Math.min(score / 30 * 100, 100));

    fill.style.width = percentage + "%";

    bar.appendChild(fill);

    return bar;

}


function displayInterestProfile() {

    const profiles =
        calculateInterestScores(allVideos, userData);

    const sortedProfiles =
        Object.values(profiles);

    sortedProfiles.sort(function(a, b) {

        return b.totalScore - a.totalScore;

    });

    interestContainer.innerHTML = "";


    sortedProfiles.forEach(function(profile) {

        const card = document.createElement("article");

        card.className = "interest-card";


        const title = createTextElement(
            "h3",
            profile.category
        );

        const status = createTextElement(
            "p",
            profile.status,
            "interest-status"
        );


        const shortLabel = createTextElement(

            "p",

            "Short-term score: " +
            profile.shortTermScore.toFixed(2)

        );

        const shortBar = createInterestBar(

            profile.shortTermScore,

            "short"

        );


        const longLabel = createTextElement(

            "p",

            "Long-term score: " +
            profile.longTermScore.toFixed(2)

        );

        const longBar = createInterestBar(

            profile.longTermScore,

            "long"

        );


        const stats = createTextElement(

            "p",

            "Exposures: " + profile.exposures +
            " | Effective clicks: " + profile.clicks +
            " | Active days: " +
            profile.activeDays.length,

            "interest-stats"

        );


        card.appendChild(title);

        card.appendChild(status);

        card.appendChild(shortLabel);

        card.appendChild(shortBar);

        card.appendChild(longLabel);

        card.appendChild(longBar);

        card.appendChild(stats);


        if (isInCooldown(profile.category, userData)) {

            const remainingHours = Math.ceil(

                (
                    userData.cooldowns[profile.category] -
                    Date.now()
                ) / (60 * 60 * 1000)

            );

            const cooldownStatus = createTextElement(

                "p",

                "Paused for another " +
                remainingHours + " hour(s)",

                "cooldown-status"

            );

            card.appendChild(cooldownStatus);


            const resumeButton = createButton(

                "Resume",

                function() {

                    resumeCategory(profile.category);

                }

            );

            card.appendChild(resumeButton);

        } else {

            const pauseButton = createButton(

                "Pause for 24h",

                function() {

                    pauseCategory(profile.category);

                }

            );

            pauseButton.classList.add("cooldown-button");

            card.appendChild(pauseButton);

        }

        interestContainer.appendChild(card);

    });

}


function displaySavedVideos() {

    const savedVideos =
        allVideos.filter(function(video) {

            return userData.savedVideos.includes(video.id);

        });

    savedContainer.innerHTML = "";

    if (savedVideos.length === 0) {

        savedContainer.textContent =
            "You have not saved any videos yet.";

        return;

    }

    savedVideos.forEach(function(video) {

        const card = createVideoCard(video, false);

        savedContainer.appendChild(card);

    });

}


function showPage(pageId) {

    currentPage = pageId;

    exposureObserver.disconnect();


    pages.forEach(function(page) {

        page.classList.toggle(

            "active-page",

            page.id === pageId

        );

    });


    navButtons.forEach(function(button) {

        button.classList.toggle(

            "active",

            button.dataset.page === pageId

        );

    });


    if (pageId === "discover-page") {

        refreshFeed();

    } else if (pageId === "interests-page") {

        displayInterestProfile();

    } else if (pageId === "saved-page") {

        displaySavedVideos();

    }

}


navButtons.forEach(function(button) {

    button.addEventListener("click", function() {

        showPage(button.dataset.page);

    });

});


discoverySlider.addEventListener(

    "input",

    updateDiscoveryBalance

);

discoverySlider.addEventListener(

    "change",

    refreshFeed

);


document.getElementById("refresh-feed")
    .addEventListener("click", refreshFeed);


controlMode.addEventListener("change", function() {

    userData.settings.controlMode = controlMode.value;

    saveUserData(userData);

    refreshFeed();

});


document.getElementById("reset-profile")
    .addEventListener("click", function() {

        const confirmed = window.confirm(

            "Reset your interaction history, " +
            "saved videos and recommendation settings?"

        );

        if (confirmed) {

            resetUserData();

            location.reload();

        }

    });


async function initialiseApp() {

    try {

        allVideos = await loadVideos();

        discoverySlider.value =
            userData.settings.discoveryRatio;

        controlMode.value =
            userData.settings.controlMode;

        updateDiscoveryBalance();

        refreshFeed();

        console.log(
            "Dataset loaded successfully:",
            allVideos.length,
            "videos"
        );

    } catch (error) {

        console.error("Application error:", error);

        videoContainer.textContent =
            "Unable to load videos. Check the browser console.";

    }

}


initialiseApp();
