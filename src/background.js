// Background script for RSI Assist
// Manages action popup routing based on whether the floating list is displayed on the active tab.

function canDisplayFloatingList(url)
{
	console.log('RSI Assist Debug: checking if URL can display floating list:', url);
	if (!url)
	{
		console.log('RSI Assist Debug: URL is empty/falsy, returning false.');
		return false;
	}

	const result = url.startsWith('http://') || url.startsWith('https://');
	console.log('RSI Assist Debug: canDisplayFloatingList result:', result);
	return result;
}

function updateTabAction(tabId, url)
{
	console.log('RSI Assist Debug: updateTabAction for tabId:', tabId, 'url:', url);
	if (!canDisplayFloatingList(url))
	{
		console.log('RSI Assist Debug: URL cannot display floating list. Setting popup to popup.html');
		chrome.action.setPopup({ tabId: tabId, popup: 'popup.html' });
		return;
	}

	console.log('RSI Assist Debug: URL can display floating list. Setting popup to empty (onClicked).');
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
	console.log('RSI Assist Debug: checkAndToggleFloatingList called for tabId:', tabId);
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
				console.log('RSI Assist Debug: checkFloatingList failed or content script not present:', chrome.runtime.lastError ? chrome.runtime.lastError.message : 'no response');
				console.log('RSI Assist Debug: attempting to inject content.js into tabId:', tabId);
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
							console.log('RSI Assist Debug: Script injection error:', chrome.runtime.lastError.message);
							chrome.action.setPopup({ tabId: tabId, popup: 'popup.html' });
							if (chrome.action.openPopup)
							{
								chrome.action.openPopup().catch(() => {});
							}
							return;
						}

						console.log('RSI Assist Debug: Script injected successfully. Sending showFloatingList message.');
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

			console.log('RSI Assist Debug: checkFloatingList response received. isOpen:', response.isOpen);
			if (response.isOpen)
			{
				console.log('RSI Assist Debug: Floating list is open. Displaying popup menu.');
				chrome.action.setPopup({ tabId: tabId, popup: 'popup.html' });
				if (chrome.action.openPopup)
				{
					chrome.action.openPopup().catch(() => {});
				}
				return;
			}

			console.log('RSI Assist Debug: Floating list is not open. Displaying floating list.');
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
		console.log('RSI Assist Debug: action button clicked on tab:', tab);
		if (!tab || !tab.id)
		{
			console.log('RSI Assist Debug: tab or tab.id is missing.');
			return;
		}

		if (!canDisplayFloatingList(tab.url))
		{
			console.log('RSI Assist Debug: clicked tab URL cannot display floating list. Setting popup and opening popup menu.');
			chrome.action.setPopup({ tabId: tab.id, popup: 'popup.html' });
			if (chrome.action.openPopup)
			{
				chrome.action.openPopup().catch(() => {});
			}
			return;
		}

		console.log('RSI Assist Debug: clicked tab URL can display floating list. Checking state...');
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
