// Background script for RSI Assist
// Manages action popup routing based on whether the floating list is displayed on the active tab.

function canDisplayFloatingList(url)
{
	if (!url)
	{
		return false;
	}

	const result = url.startsWith('http://') || url.startsWith('https://');
	return result;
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
