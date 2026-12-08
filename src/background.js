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
	}
	else
	{
		chrome.action.setPopup({ tabId: tabId, popup: '' });
	}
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
			if (tab && tab.url)
			{
				updateTabAction(activeInfo.tabId, tab.url);
			}
			else
			{
				chrome.action.setPopup({ tabId: activeInfo.tabId, popup: '' });
			}
		});
	}
);

chrome.tabs.onUpdated.addListener
(
	function (tabId, changeInfo, tab)
	{
		if (changeInfo.url || changeInfo.status === 'complete')
		{
			if (tab && tab.url)
			{
				updateTabAction(tabId, tab.url);
			}
		}
	}
);

function updateActiveTabAction()
{
	chrome.tabs.query
	(
		{ active: true, currentWindow: true },
		function (tabs)
		{
			if (tabs.length > 0 && tabs[0].id)
			{
				updateTabAction(tabs[0].id, tabs[0].url);
			}
		}
	);
}

// Handle toolbar icon click
chrome.action.onClicked.addListener
(
	function (tab)
	{
		if (tab && tab.id)
		{
			if (!canDisplayFloatingList(tab.url))
			{
				chrome.action.setPopup({ tabId: tab.id, popup: 'popup.html' });
				if (chrome.action.openPopup)
				{
					chrome.action.openPopup().catch(() => {});
				}
				return;
			}

			// First, try sending message in case content script is already injected
			chrome.tabs.sendMessage
			(
				tab.id,
				{
					action: 'checkFloatingList'
				},
				function (response)
				{
					if (chrome.runtime.lastError || !response)
					{
						// Content script not present yet, inject it using activeTab permission
						chrome.scripting.executeScript
						(
							{
								target: { tabId: tab.id },
								files: ['content.js']
							},
							function ()
							{
								if (chrome.runtime.lastError)
								{
									console.log('Script injection note:', chrome.runtime.lastError.message);
									chrome.action.setPopup({ tabId: tab.id, popup: 'popup.html' });
									if (chrome.action.openPopup)
									{
										chrome.action.openPopup().catch(() => {});
									}
									return;
								}
								chrome.tabs.sendMessage
								(
									tab.id,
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
						// Already open -> show popup menu
						chrome.action.setPopup({ tabId: tab.id, popup: 'popup.html' });
						if (chrome.action.openPopup)
						{
							chrome.action.openPopup().catch(() => {});
						}
					}
					else
					{
						// Not open -> show floating list
						chrome.tabs.sendMessage
						(
							tab.id,
							{
								action: 'showFloatingList'
							}
						);
					}
				}
			);
		}
	}
);

// Listen for messages from content script regarding floating list state
chrome.runtime.onMessage.addListener
(
	function (request, sender, sendResponse)
	{
		if (sender.tab && sender.tab.id)
		{
			if (request.action === 'floatingListOpened')
			{
				chrome.action.setPopup({ tabId: sender.tab.id, popup: 'popup.html' });
			}
			else if (request.action === 'floatingListClosed')
			{
				chrome.action.setPopup({ tabId: sender.tab.id, popup: '' });
			}
		}
	}
);
