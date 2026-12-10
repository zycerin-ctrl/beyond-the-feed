function generateBaseline(videos, userData, limit = 10) {

    const profiles =
        calculateInterestScores(videos, userData);

    const available = videos.filter(function(video) {

        return !isInCooldown(video.category, userData);

    });

    const ranked = shuffleVideos(available);

    ranked.sort(function(a, b) {

        return profiles[b.category].totalScore -
               profiles[a.category].totalScore;

    });

    return ranked.slice(0, limit);

}


function calculateFeedStats(videos) {

    const categoryCounts = {};

    videos.forEach(function(video) {

        const category = video.category;

        if (!categoryCounts[category]) {

            categoryCounts[category] = 0;

        }

        categoryCounts[category]++;

    });

    const categoryCoverage =
        Object.keys(categoryCounts).length;

    let highestShare = 0;

    if (videos.length > 0) {

        highestShare =
            Math.max(...Object.values(categoryCounts)) /
            videos.length * 100;

    }

    return {

        total: videos.length,

        coverage: categoryCoverage,

        highestShare: highestShare,

        counts: categoryCounts

    };

}


function displayLabStats(containerId, stats, totalCategories) {

    const container =
        document.getElementById(containerId);

    container.innerHTML = "";

    container.appendChild(

        createTextElement(
            "p",
            "Recommended videos: " + stats.total
        )

    );

    container.appendChild(

        createTextElement(
            "p",
            "Category coverage: " +
            stats.coverage + " / " + totalCategories
        )

    );

    container.appendChild(

        createTextElement(
            "p",
            "Highest category share: " +
            stats.highestShare.toFixed(1) + "%"
        )

    );

}


function displayDistribution(
    categories,
    baselineStats,
    adaptiveStats
) {

    const container =
        document.getElementById("lab-distribution");

    container.innerHTML = "";

    categories.forEach(function(category) {

        const baselineCount =
            baselineStats.counts[category] || 0;

        const adaptiveCount =
            adaptiveStats.counts[category] || 0;


        container.appendChild(

            createTextElement("h3", category)

        );


        let baselinePercent = 0;

        let adaptivePercent = 0;

        if (baselineStats.total > 0) {

            baselinePercent =
                baselineCount / baselineStats.total * 100;

        }

        if (adaptiveStats.total > 0) {

            adaptivePercent =
                adaptiveCount / adaptiveStats.total * 100;

        }


        container.appendChild(

            createTextElement(
                "p",
                "Baseline: " + baselineCount +
                " videos (" +
                baselinePercent.toFixed(0) + "%)"
            )

        );

        const baselineBar = document.createElement("div");

        baselineBar.className = "interest-bar";

        const baselineFill = document.createElement("div");

        baselineFill.className =
            "interest-bar-fill short";

        baselineFill.style.width =
            baselinePercent + "%";

        baselineBar.appendChild(baselineFill);

        container.appendChild(baselineBar);


        container.appendChild(

            createTextElement(
                "p",
                "Beyond the Feed: " + adaptiveCount +
                " videos (" +
                adaptivePercent.toFixed(0) + "%)"
            )

        );

        const adaptiveBar = document.createElement("div");

        adaptiveBar.className = "interest-bar";

        const adaptiveFill = document.createElement("div");

        adaptiveFill.className =
            "interest-bar-fill long";

        adaptiveFill.style.width =
            adaptivePercent + "%";

        adaptiveBar.appendChild(adaptiveFill);

        container.appendChild(adaptiveBar);

    });

}


function runFeedComparison() {

    if (allVideos.length === 0) {

        document.getElementById("lab-message").textContent =
            "The video dataset is not ready.";

        return;

    }


    const baseline =
        generateBaseline(allVideos, userData, 10);

    const adaptive =
        generateRecommendations(allVideos, userData, 10);


    const baselineStats = calculateFeedStats(baseline);

    const adaptiveStats = calculateFeedStats(adaptive);


    const categories = [...new Set(

        allVideos.map(function(video) {

            return video.category;

        })

    )];


    displayLabStats(
        "baseline-results",
        baselineStats,
        categories.length
    );

    displayLabStats(
        "adaptive-results",
        adaptiveStats,
        categories.length
    );

    displayDistribution(
        categories,
        baselineStats,
        adaptiveStats
    );


    const baseRatio =
        userData.settings.discoveryRatio;

    const effectiveRatio =
        getEffectiveDiscoveryRatio(userData);

    document.getElementById("lab-message").textContent =

        "Control mode: " +
        userData.settings.controlMode +

        " | User discovery target: " +
        baseRatio + "%" +

        " | Effective discovery target: " +
        effectiveRatio + "%";

    console.log("Baseline results:", baselineStats);

    console.log("Beyond the Feed results:", adaptiveStats);

}


document.getElementById("run-comparison")
    .addEventListener("click", runFeedComparison);
