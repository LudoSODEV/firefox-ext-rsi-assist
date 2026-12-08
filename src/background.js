// Background script for RSI Assist
// Manages action popup routing based on whether the floating list is displayed on the active tab.

function canDisplayFloatingList(url)
{
	if (!url)
	{
		return false;
	}
	return url.startsWith('http://') || url.startsWith('https://');
}

function updateTabAction(tabId, url)
{
	if (!canDisplayFloatingList(url))
	{
		chrome.action.setPopup({ tabId: tabId, popup: 'popup.html' });
		return;
	}

	chrome.action.setPopup({ tabId: tabId, popup: '' });
}

// Initialize action popup on install or startup
chrome.runtime.onInstalled.addListener
(
	function ()
	{
		updateActiveTabAction();
	}
);

chrome.runtime.onStartup.addListener
(
	function ()
	{
		updateActiveTabAction();
	}
);

// Update action popup when tab changes or activates
chrome.tabs.onActivated.addListener
(
	function (activeInfo)
	{
		chrome.tabs.get(activeInfo.tabId, function (tab)
		{
			if (!tab || !tab.url)
			{
				chrome.action.setPopup({ tabId: activeInfo.tabId, popup: '' });
				return;
			}

			updateTabAction(activeInfo.tabId, tab.url);
		});
	}
);

chrome.tabs.onUpdated.addListener
(
	function (tabId, changeInfo, tab)
	{
		if (!changeInfo.url && changeInfo.status !== 'complete')
		{
			return;
		}

		if (!tab || !tab.url)
		{
			return;
		}

		updateTabAction(tabId, tab.url);
	}
);

function updateActiveTabAction()
{
	chrome.tabs.query
	(
		{ active: true, currentWindow: true },
		function (tabs)
		{
			if (!tabs || tabs.length === 0 || !tabs[0].id)
			{
				return;
			}

			updateTabAction(tabs[0].id, tabs[0].url);
		}
	);
}

function checkAndToggleFloatingList(tabId)
{
	chrome.tabs.sendMessage
	(
		tabId,
		{
			action: 'checkFloatingList'
		},
		function (response)
		{
			if (chrome.runtime.lastError || !response)
			{
				chrome.scripting.executeScript
				(
					{
						target: { tabId: tabId },
						files: ['content.js']
					},
					function ()
					{
						if (chrome.runtime.lastError)
						{
							console.log('Script injection note:', chrome.runtime.lastError.message);
							chrome.action.setPopup({ tabId: tabId, popup: 'popup.html' });
							if (chrome.action.openPopup)
							{
								chrome.action.openPopup().catch(() => {});
							}
							return;
						}

						chrome.tabs.sendMessage
						(
							tabId,
							{
								action: 'showFloatingList'
							}
						);
					}
				);
				return;
			}

			if (response.isOpen)
			{
				chrome.action.setPopup({ tabId: tabId, popup: 'popup.html' });
				if (chrome.action.openPopup)
				{
					chrome.action.openPopup().catch(() => {});
				}
				return;
			}

			chrome.tabs.sendMessage
			(
				tabId,
				{
					action: 'showFloatingList'
				}
			);
		}
	);
}

// Handle toolbar icon click
chrome.action.onClicked.addListener
(
	function (tab)
	{
		if (!tab || !tab.id)
		{
			return;
		}

		if (!canDisplayFloatingList(tab.url))
		{
			chrome.action.setPopup({ tabId: tab.id, popup: 'popup.html' });
			if (chrome.action.openPopup)
			{
				chrome.action.openPopup().catch(() => {});
			}
			return;
		}

		chrome.action.setPopup({ tabId: tab.id, popup: '' });
		checkAndToggleFloatingList(tab.id);
	}
);

// Listen for messages from content script regarding floating list state
chrome.runtime.onMessage.addListener
(
	function (request, sender, sendResponse)
	{
		if (!sender.tab || !sender.tab.id)
		{
			return;
		}

		if (request.action === 'floatingListOpened')
		{
			chrome.action.setPopup({ tabId: sender.tab.id, popup: 'popup.html' });
			return;
		}

		if (request.action === 'floatingListClosed')
		{
			chrome.action.setPopup({ tabId: sender.tab.id, popup: '' });
			return;
		}
	}
);
