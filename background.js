// Background script for RSI Assist
// Manages action popup routing based on whether the floating list is displayed on the active tab.

// Initialize action popup on install or startup
chrome.runtime.onInstalled.addListener
(
	function ()
	{
		updateActiveTabActionPopup();
	}
);

// Update action popup when tab changes or activates
chrome.tabs.onActivated.addListener
(
	function (activeInfo)
	{
		chrome.action.setPopup({ tabId: activeInfo.tabId, popup: '' });
	}
);

chrome.tabs.onUpdated.addListener
(
	function (tabId, changeInfo, tab)
	{
		if (changeInfo.status === 'complete' && tab.active)
		{
			chrome.action.setPopup({ tabId: tabId, popup: '' });
		}
	}
);

function updateActiveTabActionPopup()
{
	chrome.tabs.query
	(
		{ active: true, currentWindow: true },
		function (tabs)
		{
			if (tabs.length > 0 && tabs[0].id)
			{
				chrome.action.setPopup({ tabId: tabs[0].id, popup: '' });
			}
		}
	);
}

// Handle toolbar icon click when floating list is NOT displayed (popup is empty)
chrome.action.onClicked.addListener
(
	function (tab)
	{
		if (tab && tab.id)
		{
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
