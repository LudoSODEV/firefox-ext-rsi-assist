// Background script for RSI Assist
// Manages action popup routing based on the floating list state.

// Initialize action popup on install or startup
chrome.runtime.onInstalled.addListener
(
	function ()
	{
		updateActionPopup();
	}
);

// Also update action popup on startup
updateActionPopup();

// Update action popup when tab changes or activates
chrome.tabs.onActivated.addListener
(
	function (activeInfo)
	{
		updateActionPopup();
	}
);

chrome.tabs.onUpdated.addListener
(
	function (tabId, changeInfo, tab)
	{
		if (changeInfo.status === 'complete' && tab.active)
		{
			updateActionPopup();
		}
	}
);

function updateActionPopup()
{
	chrome.storage.local.get
	(
		['floatingList'],
		function (result)
		{
			const isFloating = !!result.floatingList;
			if (isFloating)
			{
				chrome.action.setPopup({ popup: '' });
			}
			else
			{
				chrome.action.setPopup({ popup: 'popup.html' });
			}
		}
	);
}

// Handle toolbar icon click when floating list is active (popup is disabled)
chrome.action.onClicked.addListener
(
	function (tab)
	{
		if (tab && tab.id)
		{
			chrome.storage.local.get
			(
				['floatingList'],
				function (result)
				{
					if (result.floatingList)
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
		}
	}
);

// Listen for storage changes to update action popup dynamically
chrome.storage.onChanged.addListener
(
	function (changes, areaName)
	{
		if (areaName === 'local')
		{
			updateActionPopup();
		}
	}
);
